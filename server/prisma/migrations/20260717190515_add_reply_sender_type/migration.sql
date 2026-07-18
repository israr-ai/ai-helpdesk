-- CreateEnum
CREATE TYPE "ReplySenderType" AS ENUM ('agent', 'customer');

-- AlterTable
ALTER TABLE "ticket_reply" ADD COLUMN     "senderType" "ReplySenderType" NOT NULL DEFAULT 'agent';
