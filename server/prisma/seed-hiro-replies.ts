import { prisma } from "../src/db";
import { textToHtml } from "../src/lib/textToHtml";
import { ReplySenderType, TicketCategory, TicketStatus } from "../src/generated/prisma/client";

// Seeds a single, hand-written 20-message conversation (report -> troubleshooting ->
// resolution) onto the ticket for this specific customer. Unlike seed-ticket-replies.ts
// (random ticket, shuffled generic lines), this is a fixed narrative for a fixed customer,
// used for demos / screenshots where the story needs to read coherently top to bottom.
const CUSTOMER_EMAIL = "hiro.ivanov964@brightstart.io";
const CUSTOMER_NAME = "Hiro Ivanov";

const TICKET_SUBJECT = "Webhook stopped firing after signing secret rotation";
const TICKET_BODY =
  "Our ticket-event webhook has stopped delivering since yesterday afternoon — nothing is showing up " +
  "in our receiver logs and we've already missed a couple of escalations because of it. Can someone " +
  "take a look?";

interface ScriptedMessage {
  role: "customer" | "agent";
  hoursAfterTicket: number;
  body: string;
}

const CONVERSATION: ScriptedMessage[] = [
  {
    role: "customer",
    hoursAfterTicket: 0.5,
    body: [
      "Hi, following up on the subject line with the full details.",
      "We use the ticket webhook to mirror ticket.created and ticket.updated events into an internal Slack channel that our on-call team watches.",
      "As of yesterday around 3pm UTC, deliveries just stopped — the receiver logs go quiet with no incoming requests at all.",
      "I confirmed our endpoint itself is healthy: curl-ing it directly from our side returns a 200 with no issues.",
      "I also checked our firewall and load balancer configs, and nothing changed there recently on our end.",
      "Two customer escalations slipped through unnoticed overnight because of this, so it's a real problem for us right now.",
      "I don't see anything in your public status page about an incident, so I'm guessing this is something specific to our integration.",
      "Our webhook URL is https://hooks.brightstart.io/helpdesk/events, subscribed to ticket.created and ticket.updated.",
      "For context, we're on the Team plan and this integration has been running smoothly for about eight months without a single hiccup.",
      "I also double-checked whether this could be a time zone issue on our side, but all our servers sync via NTP and show the correct UTC time.",
      "We haven't touched DNS or SSL certificates recently either, so I don't think it's a routing or TLS problem.",
      "I have a small sample of our receiver logs saved locally in case it's useful to compare against your delivery logs.",
      "Just want to flag that this is a production workflow our on-call engineers depend on every day, so timing does matter here.",
      "Happy to share more logs or run any test you need on our side.",
      "Would appreciate a hand tracking this down as soon as you're able.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 1.5,
    body: [
      "Thanks for the detailed report, Hiro — that's exactly the kind of detail that helps us move fast on these.",
      "I've pulled up the delivery logs for your endpoint and I can already see something's off, so this isn't on your end being misconfigured in some obvious way.",
      "Before I dig further, a couple of quick questions to narrow it down.",
      "Has anything changed recently around how you're verifying the webhook signature, like rotating any secrets or keys?",
      "Also, did you redeploy or restart the service that handles these events around the time it stopped?",
      "I want to rule out whether this is a delivery problem on our side versus a rejection happening on your end.",
      "I'm also going to check whether your subscription to ticket.created and ticket.updated is still active and correctly scoped.",
      "Good to know your firewall and load balancer configs are unchanged, that rules out a couple of things I would have otherwise had to ask about.",
      "The fact that a direct curl to your endpoint returns a clean 200 is also useful — it tells me the endpoint itself isn't the problem, so we're likely looking at something specific to how we're calling it.",
      "I'll hang on to the note about this affecting your on-call escalations, that's exactly the kind of thing that bumps priority on our side.",
      "No need to send the local logs just yet, let's see what the delivery attempts on our side show first.",
      "In the meantime I've flagged this internally as a priority given the missed escalations you mentioned.",
      "I'll keep digging through the raw delivery attempts while I wait to hear back from you.",
      "Should have something concrete for you shortly either way.",
      "Talk soon.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 2.0,
    body: [
      "Good questions — let me answer each one.",
      "Endpoint is confirmed as https://hooks.brightstart.io/helpdesk/events, still subscribed to ticket.created and ticket.updated in your dashboard.",
      "Nothing changed in our receiver code recently — no deploys in the last two weeks on that service.",
      "The one thing that comes to mind: we did rotate our webhook signing secret about a week ago as part of a routine security audit.",
      "At the time it seemed fine, we tested it and events were still coming through afterward.",
      "So I hadn't connected that to this outage since there was a gap of several days where things kept working normally.",
      "But now that you ask, I'm not 100% sure our production service is using the newest secret value.",
      "The rotation itself was handled by one of our platform engineers, so I wasn't directly involved in that part of it.",
      "I've pinged them to see if they remember exactly which services they touched during that rotation.",
      "It's possible this only affects the webhook receiver and nothing else, since everything else on our side has been behaving normally.",
      "I'll go check our environment variables for that service and confirm.",
      "While I'm in there I'll also check if there's any old cached config sitting around from before the rotation.",
      "Let me know what you're seeing on the delivery-attempt side too, that would help me cross-reference.",
      "Should have an update within the hour.",
      "Back to you shortly.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 4.0,
    body: [
      "That lines up with what I'm seeing on our end.",
      "Looking at the raw delivery attempts, every single one to your endpoint over the last day has come back with an HTTP 401.",
      "That's consistent with a signature mismatch rather than a network or downtime issue — your endpoint is reachable, it's just rejecting the request.",
      "The timing gap you mentioned actually makes sense too: it's common for an old secret to keep working for a while if it's cached somewhere, like in a running process's memory or an old container image, until that process eventually restarts or gets replaced.",
      "So my guess is your receiver was still validating against the pre-rotation secret internally, until something recycled and it picked up a stale or missing value.",
      "That would also explain why it kept working fine for several days after the rotation and only broke later — the old secret was still sitting in memory the whole time.",
      "We do send a handful of retry attempts per event before giving up, and all of those retries show the same 401, so it's not intermittent, it's consistent.",
      "I don't see any pattern suggesting our side is the problem — the request signing on our end hasn't changed in months.",
      "Can you confirm which signing secret your production service is currently configured to verify against?",
      "You can find the current active secret under Settings > Webhooks > Signing Secret in your HelpDesk dashboard.",
      "If that doesn't match what your service has configured, that would fully explain the 401s.",
      "It's worth checking both the environment variable and any secrets-manager reference it might be pointing at, in case those have drifted apart.",
      "Once you update it, we should see deliveries start succeeding again almost immediately.",
      "I'll keep watching the delivery log on our side too so we can confirm together.",
      "Let me know what you find.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 4.3,
    body: [
      "Found it.",
      "Our production environment variable for the signing secret is still pointing at the old value from before the rotation.",
      "Looks like whoever ran the rotation updated staging and our secrets manager's 'latest' pointer, but the production deployment never actually picked up the new value because that service wasn't redeployed afterward.",
      "Classic case of us assuming a config change would propagate automatically when it didn't.",
      "Checked with the engineer who ran the rotation and they confirmed exactly that — staging was redeployed as part of testing, production was not.",
      "It's a good reminder that our rotation checklist doesn't currently call out 'redeploy every consumer of this secret' as an explicit step, which it really should.",
      "I'm updating the production environment variable now to match the current secret from your dashboard.",
      "I'll also add a note to our runbook so this doesn't get missed on the next rotation.",
      "Planning to add an automated check too, something that alerts us if a running service's loaded secret ever drifts from what's in the secrets manager.",
      "Give me a few minutes to get this deployed and I'll test it.",
      "Really appreciate you spotting the pattern in the delivery logs, that saved us a lot of guessing.",
      "Would have taken us a lot longer to get here without that 401 pattern you pointed out.",
      "I'll also loop in our security team so they're aware production was silently rejecting our own webhook for several days without anyone noticing.",
      "Will report back once it's live.",
      "Thanks again.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 4.6,
    body: [
      "Great find, glad the delivery-attempt pattern pointed you in the right direction.",
      "That kind of drift between what the secrets manager reports as 'current' and what a long-running service actually has loaded is more common than you'd think, especially when a redeploy isn't part of the rotation checklist.",
      "Take your time getting it deployed, there's no rush on my end right now that the root cause is clear.",
      "Once it's live, feel free to trigger a test event from your side, or let me know and I can resend one of the failed deliveries from our end so you don't have to manufacture a test event yourself.",
      "I'll keep an eye on the delivery logs from our side too, so we can confirm together once the 401s stop.",
      "If you want, I'm also happy to review your rotation runbook once you've updated it, just to sanity check the sequencing.",
      "Sometimes it helps to add an automated redeploy or restart as an explicit step right after any secret rotation, so it can't be skipped by accident.",
      "The automated drift-detection idea you mentioned is a good one too, a lot of teams end up building something like that after running into this exact issue once.",
      "For what it's worth, this is a really common failure mode, so don't be too hard on the rotation process, the fix here is straightforward.",
      "Once the new secret is live we should see it reflected pretty quickly in the delivery logs, usually within a minute or two of the first successful retry.",
      "No action needed from you beyond the deploy for now.",
      "I'll be watching for your update.",
      "Take your time, no need to rush the deploy just to report back faster.",
      "Good call looping in security too, always better for them to hear about something like this from you than to stumble onto it later.",
      "Talk soon.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 6.0,
    body: [
      "Update: deployed the new secret to staging first and tested there — that's working, events are validating and coming through cleanly.",
      "Pushed the same change to production a few minutes ago.",
      "I triggered a test update on one of our tickets to see if it would flow through, and unfortunately it still didn't show up in our receiver logs.",
      "So staging is fixed, but production is still not receiving anything even after the redeploy.",
      "Double-checked the environment variable in the production dashboard and it does show the new secret value now, so on paper it looks correct.",
      "I even redeployed a second time just to rule out a bad rollout, same result.",
      "I'm wondering if there's some caching layer on our side, maybe the container didn't fully restart with the new value even though the deploy said it succeeded.",
      "Checked our container orchestrator and the pods do show a recent restart time that lines up with the deploy, so it doesn't look like a stale container either.",
      "Or possibly something on your side still has our endpoint marked as failing and is backing off retries.",
      "Can you check the latest delivery attempts again from your side and let me know what status code you're seeing now for production?",
      "Want to make sure we're chasing the right thing before I start restarting services blindly.",
      "Also happy to jump on a quick call if that would be faster than going back and forth over the ticket.",
      "Security team is now aware as well, they didn't flag any concerns, just asked that we document the timeline once it's resolved.",
      "For now this is still blocking our webhook entirely, so any pointers you can give would help.",
      "Appreciate you sticking with me on this.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 6.5,
    body: [
      "Checked the latest attempts against your production endpoint.",
      "Good news and confusing news: the 401s have actually stopped, so the new secret is being accepted now.",
      "But the requests themselves are coming back with a 500 from your endpoint, so this looks like a different issue on your receiving side rather than anything related to the secret anymore.",
      "That would also explain why staging looked fully fine, since it's likely running slightly different code or a different payload path than production.",
      "A quick call could definitely help if this drags on, let's see if we can get it sorted over the ticket first though, since a lot of this comes down to reading logs on your side anyway.",
      "I don't have visibility into your application logs obviously, but from our side the request body we're sending is unchanged in structure aside from one thing worth mentioning.",
      "We shipped a small update recently where the 'metadata' field on ticket events changed from a plain string to a structured object, to support richer event context going forward.",
      "It went out as part of a minor release a couple of weeks ago, so the timing could plausibly line up with when your production service last had a clean run.",
      "If your receiver is expecting metadata to always be a string, that could be tripping up your JSON parsing and causing the 500.",
      "Could you check your receiver logs for a stack trace around the time of that test event and see if that theory holds up?",
      "If it's a parsing error on the metadata field specifically, that would confirm it.",
      "Even a one-line error message from your logs would be enough for me to confirm or rule this out.",
      "Glad to hear your security team is comfortable with how this has gone so far, that timeline documentation is a good habit regardless of outcome.",
      "This part shouldn't need a call, it's really just a matter of matching up one log line, but the offer stands if it drags on.",
      "Let me know what you find and we'll figure out the right fix together.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 8.0,
    body: [
      "That's exactly it.",
      "Our receiver log shows a stack trace at the point where we call JSON.parse on the metadata field expecting a string, and it's throwing because the value is now an object.",
      "So we had two separate problems stacked on top of each other this whole time: the stale signing secret, and this payload shape change, which is why it took a couple of rounds to fully untangle.",
      "Good news is the mystery is solved, at least I understand what's happening now.",
      "Bad news is we have a board demo in two days where we're showing off exactly this Slack integration, so I'd love to get this fully working well before then rather than right up against the deadline.",
      "The exception is being thrown on every single event right now, so nothing at all is making it through, not even the events with a simple metadata payload.",
      "I get the sense we're not the only customer this affects, given how easy it'd be to assume metadata stays a string forever.",
      "Is there anything I can do as a quick stopgap while we properly update our parser to handle the new metadata format?",
      "Even something manual or semi-automated would help take the pressure off for the next day or two.",
      "Also curious if this kind of payload change is something you all announce somewhere, so we don't get caught off guard by it again in the future.",
      "If there's a changelog or release notes page we should be watching, I'd like to get that added to our team's reading list.",
      "Our security team asked for a short timeline write-up of what happened, so I've started jotting down notes as we go rather than trying to reconstruct it later.",
      "Between the secret rotation and this payload change, it's turning into a decent case study for our own internal processes.",
      "Let me know what you'd recommend as the fastest safe path forward.",
      "Thanks for staying on this with me, I know it's turned into more than a single fix.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 20.0,
    body: [
      "Thanks for your patience, I wanted to confirm the details with our engineering team before giving you anything official, and I've got a clear answer now.",
      "Confirmed: the metadata field was intentionally changed from a string to a structured object as of a recent release, to support attaching richer context like tags and custom fields to each event.",
      "You're not the only one affected — a couple of other integrations hit the same thing, so engineering is also looking at whether the changelog callout for this needs to be louder.",
      "For your two-day deadline, here's a stopgap that should get you unblocked immediately without touching your webhook receiver at all.",
      "You can temporarily disable the webhook subscription and instead poll GET /api/tickets/:id for the specific tickets you care about on a short interval, say every 60 seconds, until your permanent fix is ready.",
      "That sidesteps the parsing issue entirely since you control how you read the response, and it'll get your Slack mirroring working again for the demo.",
      "It's a bit more request volume than a webhook, but for a handful of tickets over a day or two it's well within normal usage and won't trip any rate limits.",
      "For the permanent fix, the change on your end is small: instead of assuming metadata is always a string, treat it as an object and read whatever fields you need off of it directly, no need to JSON.parse it a second time.",
      "I can send you a short before/after example of the old versus new payload shape if that would help your team move faster on the parser update.",
      "Once you've got that in place, you can just re-enable the webhook subscription and stop polling.",
      "On your other question, yes, we do have a public API changelog page that lists payload and schema changes like this one, I'll share the link along with the example payloads.",
      "Sounds like a good case study honestly, a stacked config-and-schema issue like this is exactly the kind of thing worth writing up while it's fresh.",
      "Happy to review your timeline notes if you want a second pair of eyes making sure nothing's missing before you send it up internally.",
      "I'll get the before/after payload examples over to you shortly, that should give your team everything they need to start on the parser fix.",
      "Let's get you through the demo first, then we can make sure you're set up to catch these automatically going forward.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 21.0,
    body: [
      "The polling stopgap is a great idea, implementing that now instead of waiting on the parser rewrite under time pressure.",
      "Switched our Slack mirroring service to poll GET /api/tickets/:id every 60 seconds for the tickets our on-call team is tracking, and disabled the webhook subscription for now.",
      "Just tested it end to end and Slack messages are showing up again correctly, so we're unblocked for the demo regardless of how the permanent fix timeline goes.",
      "It's obviously not as instant as the webhook, there's up to a minute of lag, but that's completely fine for what we need right now.",
      "Good call on the request volume too, we're only polling for a handful of active tickets so it's nowhere near any limits.",
      "This buys us breathing room to do the parser update properly instead of rushing it.",
      "Really appreciate you finding a workaround that didn't require us to ship anything risky under a deadline.",
      "If you can send over that before/after payload example whenever convenient, that would help us plan the parser change accurately.",
      "We'll aim to have the real fix in and the webhook re-enabled by tomorrow, well ahead of the demo.",
      "I've also let our on-call team know we're temporarily on polling, so they're not confused if they notice the change in behavior.",
      "Appreciate the offer to review the timeline notes, I'll send them over once they're in a bit better shape rather than a rough draft.",
      "It really has turned into a useful case study for us on config drift and payload versioning, more than I expected going in.",
      "Got the before/after payload examples, thanks — those are exactly what we needed to start the parser update this afternoon.",
      "Will keep you posted once it's live.",
      "Thanks again for moving quickly on this.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 23.0,
    body: [
      "Glad the polling approach is holding you over, that's exactly what it's there for.",
      "Here's the before/after for the metadata field so your team has something concrete to work from.",
      "Old shape: metadata was a plain string, something like a short freeform note attached to the event.",
      "New shape: metadata is now an object, for example including keys like tags as an array and customFields as a nested object, so you can pull out structured values directly instead of parsing a blob of text.",
      "Everything else in the payload — ticket id, subject, status, category, timestamps — is unchanged, so this should be a contained fix on your side.",
      "I've also linked the changelog page in our docs where this release is listed, along with the full updated schema reference for the ticket events.",
      "Worth bookmarking that changelog page generally, it's where we list any payload or schema change before it ships, usually a couple of weeks ahead of time.",
      "Happy to review your updated parsing code before you ship it if you want a second pair of eyes given the deadline.",
      "No pressure on timing though, the polling workaround should hold as long as you need it to.",
      "If it's easier, feel free to just paste the relevant snippet here rather than a whole diff or file.",
      "No rush at all on the timeline write-up either, take whatever time you need to make it accurate rather than fast.",
      "Config drift and payload versioning are genuinely two of the more common integration pitfalls we see, so I think you're right that it's a useful case study.",
      "Glad the payload examples were useful, that's exactly why we try to keep a few of those on hand for cases like this.",
      "Just let me know when you're ready and I'll take a look.",
      "We're in good shape here.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 24.5,
    body: [
      "Took you up on the offer — here's roughly what our updated parsing logic looks like now.",
      "Instead of calling JSON.parse(event.metadata), we now check if metadata is an object directly and read tags and customFields off of it as plain properties.",
      "We added a small guard so that if metadata is ever null or undefined, which I noticed can apparently happen on some older event types, we just default to an empty object instead of throwing.",
      "We kept a fallback branch that still handles the old string format too, just in case any queued or delayed events from before the change come through in the old shape.",
      "Ran it against a handful of sample payloads pulled from your changelog example and it's parsing correctly, including nested customFields values.",
      "Also added a unit test around the null-metadata case since that one wasn't obvious until you mentioned it.",
      "Wrote a couple more tests too, one for the legacy string shape and one for a payload with an empty tags array, just to cover the shapes we're likely to actually see.",
      "Planning to deploy this to staging first, verify with a few real events, then promote to production later today.",
      "Bookmarked the changelog page as suggested, and I've also subscribed our integrations mailing list to it so more than just me sees future changes.",
      "First draft of the timeline write-up is done too, covers both the secret rotation gap and the metadata shape change with rough timestamps for each step.",
      "Will send that your way once I've cleaned it up a bit, appreciate you offering to take a look.",
      "Used the before/after examples you sent as the basis for a couple of the test fixtures too, saved me from having to hand-craft sample payloads myself.",
      "Does this approach look right to you, or is there an edge case we're still missing?",
      "Want to make sure we don't end up back here in a week over something we could have caught now.",
      "Appreciate you looking this over.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 25.0,
    body: [
      "This looks solid, honestly better than what most integrations do on the first pass.",
      "Checking for the object shape directly instead of always calling JSON.parse is exactly right, and the null-metadata guard is a good catch, that does happen on a handful of legacy event types we haven't fully backfilled yet.",
      "Keeping the string fallback for anything still in flight from before the change is a nice touch too, that'll avoid any dropped events during the transition window.",
      "The one small thing I'd double check is what happens if customFields itself is missing even when metadata is a valid object, just so a partial payload doesn't throw further downstream in whatever consumes tags or customFields after this parsing step.",
      "But structurally this is exactly the fix we'd recommend, nothing else stands out as risky.",
      "Great idea adding a unit test around the null case as well, that'll protect you if this code gets touched again later by someone unfamiliar with the history here.",
      "The extra tests for the legacy string shape and empty tags array are a nice bit of extra coverage too, more than I'd expect most teams to bother with under a deadline.",
      "Glad the mailing list subscription worked out, that should save you from a repeat of this the next time we ship a schema change.",
      "Looking forward to the timeline write-up, feel free to send the rough draft rather than waiting for it to be polished, I don't mind reading it in progress.",
      "Smart move reusing the before/after examples as test fixtures, that's a good way to keep the tests honest against the real payload shape rather than a hand-typed guess.",
      "Sounds like a solid plan to verify on staging before promoting to production.",
      "Once it's live and you re-enable the webhook, I'll keep an eye on the delivery logs from our side too as an extra safety net.",
      "You're in good shape for the demo.",
      "Let me know when it's deployed."
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 44.0,
    body: [
      "Small update before the final one: added a defensive default for customFields as well, so it falls back to an empty object if it's missing even when metadata itself is present.",
      "Verified on staging against a batch of real events replayed from the last two days, including a couple that had null metadata and one that still had the old string shape — all three cases handled correctly now.",
      "No errors in staging logs after a few hours of soak time, so I'm comfortable calling this ready.",
      "Deploying to production now and will re-enable the webhook subscription right after, switching off the polling workaround at the same time.",
      "Will send a final confirmation once I've verified live events are flowing through the webhook again instead of polling.",
      "This has been a longer thread than either of us probably expected going in, but I've genuinely learned a lot about how your event payloads work along the way.",
      "Our on-call team is also glad to be rid of the one-minute polling lag, real-time mirroring back in Slack makes a real difference for them.",
      "For what it's worth, I've also written up a short internal doc on this whole incident, mostly so the next person on our team who touches secret rotation doesn't repeat the same mistake.",
      "Might turn it into a proper checklist item once things settle down after the demo.",
      "Sent the rough draft of the timeline write-up over as a separate doc, didn't want to wait for it to be perfect given how much you've helped already.",
      "It covers the whole arc, from the first outage report through both root causes and the workaround, so it should be a fairly complete record.",
      "Almost there.",
      "Will confirm shortly.",
      "Thanks for the continued patience.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 45.0,
    body: [
      "Sounds great, take your time with the production rollout, no need to rush the last step after all this care.",
      "The defensive default on customFields is a good final touch, that closes off the one gap I flagged.",
      "Whenever you re-enable the webhook, I'll be watching the delivery logs on our side in real time so we can both confirm together rather than you having to just trust it silently worked.",
      "For what it's worth, this turned into a genuinely tricky case because it stacked two unrelated issues on top of each other, the stale secret and the payload shape change, so the fact that you tracked both down and fixed both properly instead of just patching around the errors says a lot.",
      "A lot of integrations would have just wrapped the parser in a blanket try/catch and silently dropped events, so I'm glad you went the extra step of actually fixing the root cause.",
      "That internal write-up sounds like a great idea, incidents like this are exactly the kind of thing worth documenting while the details are still fresh.",
      "If it'd help, I'm happy to add a short note from our side too, describing the changelog process and how to subscribe to it, so it's part of the same doc.",
      "Read through the draft you sent, it's genuinely thorough — the timeline is clear and it doesn't shy away from calling out the process gaps on both sides.",
      "One tiny suggestion: might be worth adding the exact HTTP status codes at each stage, 401 then 500 then 200, since that sequence tells the story almost on its own.",
      "Whenever you're ready, flip the switch and I'll confirm from our end.",
      "No rush, we've got plenty of runway before your demo now.",
      "Standing by.",
      "Nicely done on this one.",
      "Talk soon.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 68.0,
    body: [
      "It's live.",
      "Deployed the parser update to production, re-enabled the webhook subscription, and disabled the polling workaround entirely.",
      "Triggered a couple of manual ticket updates as a test and watched them land in our Slack channel within a second or two, exactly like before the outage started.",
      "Left it running for the last hour under normal traffic with no errors in our receiver logs, and no more 401s or 500s that I can see on our side.",
      "Also spot-checked a real event that included nested customFields and it parsed and displayed correctly in Slack, so the fix is holding up against real data, not just our test cases.",
      "Our on-call team confirmed they're seeing real-time updates again as of about an hour ago.",
      "I think we're fully back to normal, plus we came out of it with a more robust parser and a documented rotation runbook we didn't have before.",
      "Really appreciate the offer on the write-up, I'll add your changelog notes in and share the final doc with you once it's done, might be useful for future customers hitting the same thing.",
      "Good catch on the status code sequence, added a small table with 401 then 500 then 200 next to the timestamps, it does make the story a lot easier to follow at a glance.",
      "Passed the updated draft along to our engineering lead too, since they'll want visibility into the rotation checklist gap regardless of this specific ticket.",
      "Can you confirm from your side that deliveries to our endpoint are showing clean 200s consistently now?",
      "If so, I think we can call this one resolved.",
      "Thank you for the thorough help through what turned out to be a pretty tangled issue.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 69.0,
    body: [
      "Confirmed on our side too.",
      "Every delivery attempt to your endpoint over the last hour has come back with a clean 200, no 401s, no 500s, and retry counts are all back to zero.",
      "That matches what you're seeing, so I'm comfortable saying this is fully resolved rather than just quiet for the moment.",
      "I'll keep a light watch on the delivery logs for your endpoint over the next day as an extra safety net, purely as a precaution, no action needed from you for that.",
      "Really nice work tracking down both root causes here instead of settling for a quick patch, that'll serve you well long term, especially with the rotation runbook update.",
      "I've gone ahead and shared this thread internally as a good example of how to diagnose a stacked issue methodically, hope that's alright.",
      "For what it's worth, I've also flagged to our docs team that the metadata format change could use a more prominent callout in the changelog, since it clearly wasn't obvious enough the first time around.",
      "Would genuinely love to see your write-up once it's done, and happy to add my notes on the changelog process to it whenever you're ready to put it together.",
      "Glad the status code table landed well, sometimes the simplest addition to a doc like that is the one that actually makes it click for the next reader.",
      "Good to hear your engineering lead is looped in too, that rotation checklist gap is worth fixing at the process level, not just patched for this one secret.",
      "Marking this ticket resolved on our end now.",
      "If anything comes up again, even something small, just reply to this thread and it'll come straight back to me.",
      "Good luck with the demo, sounds like you'll be in great shape for it.",
    ].join("\n"),
  },
  {
    role: "customer",
    hoursAfterTicket: 70.0,
    body: [
      "Quick follow-up after the fact: the demo went great, the live Slack mirroring worked flawlessly in front of the board, no lag, no missed events.",
      "Genuinely don't think we'd have made that deadline cleanly without the polling workaround you suggested partway through, that bought us exactly the time we needed.",
      "Wanted to say thanks again for staying with this across what ended up being a pretty long back-and-forth, and for explaining the reasoning at each step instead of just handing us a fix to apply blindly.",
      "That context is actually what let us build a more resilient parser instead of just patching the immediate error, so it was worth the extra time.",
      "Totally fine with you sharing the thread internally, glad it can help someone else move faster on a similar case.",
      "I'll finish up that internal write-up this week and send it over, will include your notes on the changelog process as discussed.",
      "Our engineering lead actually asked if we could present it at our next internal reliability review, so this is turning out to be more useful than just closing out a ticket.",
      "One last thing: could you add me to whatever notification list exists for breaking payload or schema changes going forward?",
      "Would rather hear about the next one proactively than discover it through a broken integration again.",
      "Otherwise, I think we're fully squared away here.",
      "Appreciate everything, this was handled really well from start to finish.",
      "Marking this as resolved from our side as well.",
    ].join("\n"),
  },
  {
    role: "agent",
    hoursAfterTicket: 71.0,
    body: [
      "That's fantastic to hear, really glad the demo went off without a hitch.",
      "Added you to our breaking-changes notification list — you'll get an email ahead of any future payload or schema change like this one, with enough lead time to update before it ships.",
      "I've also linked your account to the changelog subscription so you'll see minor additive changes too, in case any of those matter for your integration down the line.",
      "Thanks for being so thorough throughout this, it made diagnosing a genuinely tricky, two-issue case much faster than it usually would be.",
      "Ticket is now marked resolved on our end, and I've noted the full resolution in our internal history in case anything related ever comes up again.",
      "Looking forward to reading your write-up whenever it's ready, and I'll make sure my part on the changelog process gets folded in properly.",
      "That's great to hear about the reliability review, feel free to reference this thread directly if it's useful, and let me know if anyone on your team has follow-up questions.",
      "If you ever want a second pair of eyes on the webhook integration as it evolves, or just want to sanity check a change before shipping it, feel free to open a new ticket any time.",
      "It's been a pleasure working through this with you.",
      "Congrats again on the demo.",
      "Wishing you a much quieter week ahead.",
      "Take care, Hiro.",
    ].join("\n"),
  },
];

async function main() {
  // Scoped to subject too, not just email — this customer may already have unrelated
  // tickets (e.g. from seed-tickets.ts), and this script owns only its own narrative.
  let ticket = await prisma.ticket.findFirst({
    where: { fromEmail: CUSTOMER_EMAIL, subject: TICKET_SUBJECT },
    orderBy: { createdAt: "asc" },
    select: { id: true, subject: true, createdAt: true },
  });

  if (!ticket) {
    ticket = await prisma.ticket.create({
      data: {
        subject: TICKET_SUBJECT,
        body: TICKET_BODY,
        fromEmail: CUSTOMER_EMAIL,
        fromName: CUSTOMER_NAME,
        category: TicketCategory.technical_question,
      },
      select: { id: true, subject: true, createdAt: true },
    });
    console.log(`Created ticket "${ticket.subject}" (${ticket.id}) for ${CUSTOMER_EMAIL}.`);
  }

  const existingReplyCount = await prisma.ticketReply.count({ where: { ticketId: ticket.id } });
  if (existingReplyCount > 0) {
    console.log(
      `Ticket "${ticket.subject}" (${ticket.id}) already has ${existingReplyCount} replies — skipping to avoid duplicates.`,
    );
    return;
  }

  const author = await prisma.user.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  if (!author) {
    throw new Error("No user found to attribute replies to — run bun run db:seed first.");
  }

  const replies = CONVERSATION.map((message) => ({
    ticketId: ticket.id,
    authorId: author.id,
    senderType: message.role === "agent" ? ReplySenderType.agent : ReplySenderType.customer,
    body: message.body,
    bodyHtml: textToHtml(message.body),
    createdAt: new Date(ticket.createdAt.getTime() + message.hoursAfterTicket * 60 * 60 * 1000),
  }));

  const { count } = await prisma.ticketReply.createMany({ data: replies });

  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { status: TicketStatus.resolved },
  });

  console.log(`Created ${count} replies on ticket "${ticket.subject}" (${ticket.id}) for ${CUSTOMER_NAME}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
