import { prisma } from "./src/db";

async function main() {
  const byStatus = await prisma.ticket.groupBy({ by: ["status"], _count: true });
  console.log("by status:", byStatus);
  const resolvedNoTimestamp = await prisma.ticket.count({
    where: { status: { in: ["resolved", "closed"] }, resolvedAt: null },
  });
  console.log("resolved/closed missing resolvedAt (pre-existing, from before this migration):", resolvedNoTimestamp);
}

main().finally(() => prisma.$disconnect());
