import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_BASE_PATH = path.join(__dirname, "../../knowledge-base.md");

let cached: string | null = null;

export function getKnowledgeBase(): string {
  cached ??= readFileSync(KNOWLEDGE_BASE_PATH, "utf-8");
  return cached;
}
