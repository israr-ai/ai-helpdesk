import { Role, type Role as RoleType } from "core";
import { Badge } from "@/components/ui/badge";

const ROLE_STYLES: Record<RoleType, string> = {
  [Role.admin]: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  [Role.agent]: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
};

export function RoleBadge({ role }: { role: RoleType }) {
  return <Badge className={`capitalize ${ROLE_STYLES[role]}`}>{role}</Badge>;
}
