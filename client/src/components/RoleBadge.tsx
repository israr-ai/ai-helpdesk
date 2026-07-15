import { Badge } from "@/components/ui/badge";

const ROLE_STYLES = {
  admin:
    "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  agent: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
} as const;

export function RoleBadge({ role }: { role: keyof typeof ROLE_STYLES }) {
  return (
    <Badge className={`capitalize ${ROLE_STYLES[role]}`}>{role}</Badge>
  );
}
