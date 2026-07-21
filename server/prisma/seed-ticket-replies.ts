import { prisma } from "../src/db";
import { textToHtml } from "../src/lib/textToHtml";
import { ReplySenderType } from "../src/generated/prisma/client";

// "Ticket <N>" = the Nth ticket ever created, oldest-first. Pass N as a CLI arg, e.g.
// `bun prisma/seed-ticket-replies.ts 100`; defaults to 110.
const TICKET_POSITION = Number(process.argv[2] ?? 110);
const REPLY_COUNT = 20;
const HOURS_BETWEEN_REPLIES = 6;

const AGENT_OPENERS = [
  "Thanks so much for the detailed report — I've pulled up your account and I'm looking into this right now.",
  "Appreciate your patience here. I want to walk through everything you've described so far.",
  "Good news — I think I've narrowed down what's going on, let me explain.",
  "Sorry for the back and forth on this one, I know it's been a longer thread than usual.",
  "I just synced with our engineering team about your case, here's where things stand.",
];

const AGENT_BODY_LINES = [
  "First, I double-checked the account settings and everything looks correctly configured on our end.",
  "I also reviewed the recent activity logs tied to your account for the last few days.",
  "It looks like there may be a delay somewhere between our system and the notification you're expecting.",
  "I've gone ahead and flagged this internally so our team has full visibility into the timeline.",
  "Just to confirm, could you let me know the exact time you noticed the issue occur?",
  "In the meantime, I've applied a temporary workaround that should keep things moving on your end.",
  "I want to make sure we get to the root cause rather than just patching the symptom.",
  "I've also attached some notes from a similar case we resolved last month for reference.",
  "Once you get a chance to try the workaround, let me know if the behavior changes at all.",
  "I'll keep monitoring this closely and will follow up as soon as I hear back from the team.",
  "If it would help, I'm happy to hop on a quick call to walk through this together.",
  "I've bumped the priority on this internally given how long it's been open.",
  "Let me know if there's any additional context that would help us move faster here.",
  "I really appreciate you sticking with us while we sort this out.",
  "I'll check back in a little while regardless of whether I hear from you sooner.",
];

const AGENT_CLOSERS = [
  "Talk soon, and thanks again for your patience.",
  "Looking forward to hearing how it goes on your end.",
  "Let me know if anything changes in the meantime.",
  "I'll be keeping an eye on this thread either way.",
  "Feel free to reply any time, day or night — I'll pick it up.",
];

const CUSTOMER_OPENERS = [
  "Thanks for getting back to me so quickly, I really appreciate it.",
  "Okay, that makes sense, here's some more detail on what I'm seeing.",
  "I tried what you suggested and wanted to give you an update.",
  "Sorry for the delay in replying, it's been a busy week on my end.",
  "Just following up again since I haven't seen much change yet.",
];

const CUSTOMER_BODY_LINES = [
  "It's still happening pretty much the same way as when I first reached out.",
  "I tried refreshing and logging out and back in, but nothing seems to change.",
  "This is starting to affect my day-to-day work, so I'd love to get it resolved soon.",
  "I checked on a different device too, and the same problem shows up there as well.",
  "For what it's worth, this only seems to happen at certain times of day.",
  "I attached a screenshot on my end in case that helps your team see what I mean.",
  "Nobody else on my team seems to be running into the same thing right now.",
  "I double checked my settings against the documentation and everything looks right to me.",
  "Let me know if you need anything else from my side to help track this down.",
  "I completely understand these things take time, so no worries about the delay.",
  "Just wanted to flag that it's a little more urgent now since a deadline is coming up.",
  "Happy to jump on a call if that would make this faster to sort out.",
  "I really appreciate how responsive you've been through all of this.",
  "Let me know what the next step looks like from here.",
  "Thanks again for staying on top of this with me.",
];

const CUSTOMER_CLOSERS = [
  "Let me know what you find whenever you get a chance.",
  "I'll keep an eye out for your next update.",
  "Thanks again for the help so far.",
  "Happy to answer anything else you need from me.",
  "Talk soon!",
];

function pick<T>(items: T[], seed: number): T {
  return items[seed % items.length];
}

function shuffledPool<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (seed + i * 7) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildBody(role: "agent" | "customer", index: number): string {
  const openers = role === "agent" ? AGENT_OPENERS : CUSTOMER_OPENERS;
  const bodyLines = role === "agent" ? AGENT_BODY_LINES : CUSTOMER_BODY_LINES;
  const closers = role === "agent" ? AGENT_CLOSERS : CUSTOMER_CLOSERS;

  const lines = [pick(openers, index), ...shuffledPool(bodyLines, index).slice(0, 8), pick(closers, index)];

  return lines.join("\n");
}

async function main() {
  const [ticket] = await prisma.ticket.findMany({
    orderBy: { createdAt: "asc" },
    skip: TICKET_POSITION - 1,
    take: 1,
    select: { id: true, subject: true, createdAt: true },
  });

  if (!ticket) {
    throw new Error(
      `Could not find the ${TICKET_POSITION}th ticket — seed more tickets first (bun run db:seed:tickets).`,
    );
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

  const replies = Array.from({ length: REPLY_COUNT }, (_, i) => {
    const role: "agent" | "customer" = i % 2 === 0 ? "agent" : "customer";
    const body = buildBody(role, i);

    return {
      ticketId: ticket.id,
      authorId: author.id,
      senderType: role === "agent" ? ReplySenderType.agent : ReplySenderType.customer,
      body,
      bodyHtml: textToHtml(body),
      createdAt: new Date(ticket.createdAt.getTime() + (i + 1) * HOURS_BETWEEN_REPLIES * 60 * 60 * 1000),
    };
  });

  const { count } = await prisma.ticketReply.createMany({ data: replies });

  console.log(`Created ${count} replies on ticket "${ticket.subject}" (${ticket.id}).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
