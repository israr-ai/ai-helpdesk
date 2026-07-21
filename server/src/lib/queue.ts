import { PgBoss } from "pg-boss";
import { globalSingleton } from "./globalSingleton";

export const boss = globalSingleton("boss", () => new PgBoss(process.env.DATABASE_URL!));
