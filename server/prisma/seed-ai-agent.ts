import { getAiAgentUser } from "../src/lib/aiAgentUser";
import { prisma } from "../src/db";

async function main() {
  const aiAgent = await getAiAgentUser();
  console.log(`AI agent ready: ${aiAgent.id}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
