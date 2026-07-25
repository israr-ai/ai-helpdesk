import { Role, type Role as RoleType } from "core";
import { Badge } from "@/components/ui/badge";

const ROLE_STYLES: Record<RoleType, string> = {
  [Role.admin]: "bg-signal-urgent/10 text-signal-urgent",
  [Role.agent]: "bg-secondary text-muted-foreground",
};

export function RoleBadge({ role }: { role: RoleType }) {
  return <Badge className={`capitalize ${ROLE_STYLES[role]}`}>{role}</Badge>;
}
