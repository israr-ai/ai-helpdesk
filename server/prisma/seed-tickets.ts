import { prisma } from "../src/db";
import { TicketCategory, TicketStatus } from "../src/generated/prisma/client";

const TICKET_COUNT = 120;

const FIRST_NAMES = [
  "Olivia", "Liam", "Emma", "Noah", "Ava", "Ethan", "Sophia", "Mason",
  "Isabella", "Lucas", "Mia", "Aiden", "Charlotte", "James", "Amelia",
  "Benjamin", "Harper", "Elijah", "Evelyn", "Alexander", "Priya", "Wei",
  "Fatima", "Diego", "Yuki", "Sofia", "Kwame", "Aisha", "Carlos", "Mei",
  "Raj", "Ingrid", "Hiro", "Zara", "Omar", "Nadia", "Tariq", "Elena",
];

const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Garcia", "Miller", "Davis",
  "Rodriguez", "Martinez", "Wilson", "Anderson", "Taylor", "Thomas",
  "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White",
  "Kim", "Chen", "Patel", "Khan", "Nguyen", "Kowalski", "Muller",
  "Rossi", "Andersson", "Ivanov",
];

const EMAIL_DOMAINS = [
  "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com",
  "protonmail.com", "acmecorp.com", "brightstart.io", "example.com",
];

interface Template {
  subject: string;
  body: string;
}

const TEMPLATES: Record<"general_question" | "technical_question" | "refund_request" | "uncategorized", Template[]> = {
  general_question: [
    { subject: "How do I reset my password?", body: "I forgot my password and the reset email never arrived. Can you help me get back into my account?" },
    { subject: "Do you offer student discounts?", body: "I'm a university student and was wondering if you offer any discounted pricing plans." },
    { subject: "What payment methods do you accept?", body: "I'd like to know which credit cards or payment options are supported before I upgrade my plan." },
    { subject: "How do I change my email address on file?", body: "I recently switched jobs and need to update the email address associated with my account." },
    { subject: "Is there a mobile app available?", body: "I mostly use my phone for everything — is there an iOS or Android app I can download?" },
    { subject: "Can I export my ticket history?", body: "I need to export all of my past support tickets for an internal audit. Is that possible?" },
    { subject: "How many team members can I add?", body: "We're growing and I want to know if there's a limit on how many agents I can add to our account." },
    { subject: "Where can I find your API documentation?", body: "I'm trying to integrate your service with our internal tools and can't find the API docs." },
    { subject: "How do I cancel my subscription?", body: "I'd like to cancel my plan at the end of the billing cycle. What's the process?" },
    { subject: "Do you support single sign-on?", body: "Our company uses Okta for SSO — is that something you support for enterprise accounts?" },
  ],
  technical_question: [
    { subject: "Getting a 500 error when uploading files", body: "Every time I try to upload an attachment larger than 5MB, I get a server error. Is this a known issue?" },
    { subject: "App keeps crashing on Safari", body: "The dashboard freezes and then crashes whenever I use Safari on my Mac. Works fine on Chrome." },
    { subject: "Webhook not firing for new events", body: "I set up a webhook endpoint but it hasn't received any events in the last two days despite new activity." },
    { subject: "Two-factor authentication not sending codes", body: "I enabled 2FA but the SMS code never arrives. I've tried resending it multiple times." },
    { subject: "Data not syncing between devices", body: "Changes I make on my laptop aren't showing up on my phone app, even after refreshing." },
    { subject: "Cannot log in after password reset", body: "I reset my password successfully but now I'm stuck on an infinite loading screen when I try to log in." },
    { subject: "API returning 429 errors", body: "We're hitting rate limits much sooner than expected even though we're well under the documented threshold." },
    { subject: "Dashboard charts not loading", body: "The analytics charts on my dashboard have been stuck on a loading spinner for the past hour." },
    { subject: "Search results look wrong", body: "Searching for recent tickets returns results from months ago instead. Something seems broken." },
    { subject: "Timezone showing incorrectly", body: "All my timestamps are off by several hours — I think the timezone setting isn't being respected." },
  ],
  refund_request: [
    { subject: "Requesting a refund for accidental upgrade", body: "I accidentally upgraded to the annual plan instead of monthly. Can I get a refund and switch back?" },
    { subject: "Charged twice this month", body: "I noticed two identical charges on my card this billing cycle and would like one refunded." },
    { subject: "Cancelled subscription but still got charged", body: "I cancelled my subscription last week but was charged again today. Please refund this charge." },
    { subject: "Product didn't meet expectations", body: "The premium plan doesn't include the features I was expecting. I'd like to request a refund within the trial period." },
    { subject: "Refund for duplicate account", body: "I accidentally created two accounts and paid for both. Please refund the duplicate." },
    { subject: "Billed after free trial cancellation", body: "I cancelled during the free trial period but was still billed for the first month." },
    { subject: "Never used the service, want a refund", body: "I signed up but never actually used the product. Can I get a full refund?" },
    { subject: "Refund needed — wrong plan selected", body: "I meant to select the team plan but was charged for the enterprise plan by mistake." },
  ],
  uncategorized: [
    { subject: "Help!!", body: "This isn't working and I don't know what to do, please call me back ASAP." },
    { subject: "question", body: "hi do you guys have support on weekends" },
    { subject: "Urgent - account locked", body: "My account got locked and I have no idea why. Need this fixed today." },
    { subject: "re: your email", body: "thanks for getting back to me, following up on this" },
    { subject: "Issue with my order", body: "Something is wrong with my recent order, not sure who to contact about this." },
    { subject: "not working", body: "it just stopped working this morning, nothing changed on my end" },
    { subject: "quick question", body: "is someone able to give me a call about my account" },
  ],
};

const CATEGORY_WEIGHTS: Array<{ category: TicketCategory | null; templates: Template[]; weight: number }> = [
  { category: TicketCategory.general_question, templates: TEMPLATES.general_question, weight: 0.3 },
  { category: TicketCategory.technical_question, templates: TEMPLATES.technical_question, weight: 0.3 },
  { category: TicketCategory.refund_request, templates: TEMPLATES.refund_request, weight: 0.2 },
  { category: null, templates: TEMPLATES.uncategorized, weight: 0.2 },
];

const SUBJECT_SUFFIXES = [" - urgent", " (follow up)", " - still waiting", " ASAP please", ""];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickWeighted<T>(items: Array<{ weight: number } & T>): T {
  const roll = Math.random();
  let cumulative = 0;
  for (const item of items) {
    cumulative += item.weight;
    if (roll <= cumulative) return item;
  }
  return items[items.length - 1];
}

function randomDaysAgo(): number {
  // Skews toward more recent dates — realistic backlog thins out over time.
  return Math.floor(Math.random() ** 2 * 270);
}

function pickStatus(daysAgo: number): TicketStatus {
  const roll = Math.random();
  if (daysAgo < 3) {
    if (roll < 0.8) return TicketStatus.open;
    if (roll < 0.95) return TicketStatus.resolved;
    return TicketStatus.closed;
  }
  if (daysAgo < 14) {
    if (roll < 0.4) return TicketStatus.open;
    if (roll < 0.8) return TicketStatus.resolved;
    return TicketStatus.closed;
  }
  if (roll < 0.1) return TicketStatus.open;
  if (roll < 0.55) return TicketStatus.resolved;
  return TicketStatus.closed;
}

function buildTicket() {
  const { category, templates } = pickWeighted(CATEGORY_WEIGHTS);
  const template = pick(templates);
  const suffix = pick(SUBJECT_SUFFIXES);

  const hasName = Math.random() > 0.1;
  const firstName = pick(FIRST_NAMES);
  const lastName = pick(LAST_NAMES);
  const fromName = hasName ? `${firstName} ${lastName}` : null;

  const domain = pick(EMAIL_DOMAINS);
  const emailLocal = `${firstName}.${lastName}${Math.floor(Math.random() * 1000)}`.toLowerCase();
  const fromEmail = `${emailLocal}@${domain}`;

  const daysAgo = randomDaysAgo();
  const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - Math.floor(Math.random() * 86_400_000));

  return {
    subject: `${template.subject}${suffix}`,
    body: template.body,
    fromEmail,
    fromName,
    status: pickStatus(daysAgo),
    category,
    createdAt,
  };
}

async function main() {
  // Unguarded createMany here would add another TICKET_COUNT tickets on every re-run
  // instead of seeding once — that's how the dev DB ended up with 1000+ tickets.
  const existingCount = await prisma.ticket.count();
  if (existingCount > 0) {
    console.log(`${existingCount} tickets already exist, skipping.`);
    return;
  }

  const tickets = Array.from({ length: TICKET_COUNT }, buildTicket);

  const { count } = await prisma.ticket.createMany({ data: tickets });

  console.log(`Created ${count} tickets.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
