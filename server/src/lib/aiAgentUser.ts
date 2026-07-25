import { randomUUID } from "node:crypto";
import { prisma } from "../db";
import { Role } from "../generated/prisma/client";

export const AI_AGENT_EMAIL = "ai-assistant@helpdesk.internal";

// Auto-resolved replies still need a real authorId (the schema has no separate
// "system" identity), so they're attributed to this dedicated bot account rather
// than a real agent. Upsert keeps this safe under concurrent job runs.
export async function getAiAgentUser() {
  return prisma.user.upsert({
    where: { email: AI_AGENT_EMAIL },
    create: {
      id: randomUUID(),
      name: "AI",
      email: AI_AGENT_EMAIL,
      emailVerified: true,
      role: Role.agent,
    },
    update: { name: "AI" },
    select: { id: true },
  });
}
