import { PgBoss } from "pg-boss";

const globalForBoss = globalThis as unknown as { boss?: PgBoss };

export const boss = globalForBoss.boss ?? new PgBoss(process.env.DATABASE_URL!);

if (process.env.NODE_ENV !== "production") globalForBoss.boss = boss;
