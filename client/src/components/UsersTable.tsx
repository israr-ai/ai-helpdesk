import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Role, type Role as RoleType } from "core";
import { PencilIcon, TrashIcon } from "lucide-react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { RoleBadge } from "@/components/RoleBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  createdAt: string;
}

interface UsersTableProps {
  onEditUser: (user: UserRow) => void;
  onDeleteUser: (user: UserRow) => void;
}

export function UsersTable({ onEditUser, onDeleteUser }: UsersTableProps) {
  const {
    data: users,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await axios.get<{ users: UserRow[] }>("/api/users");
      return res.data.users;
    },
  });

  if (isError) {
    return <ErrorMessage icon className="mt-6">Could not load users.</ErrorMessage>;
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-border">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-secondary/60">
          <tr>
            <th className="px-4 py-3 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Name
            </th>
            <th className="px-4 py-3 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Email
            </th>
            <th className="px-4 py-3 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Role
            </th>
            <th className="px-4 py-3 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Joined
            </th>
            <th className="px-4 py-3 text-right font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {isPending &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-32" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-40" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-16" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-24" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Skeleton className="ml-auto h-4 w-8" />
                </td>
              </tr>
            ))}

          {users?.map((user) => (
            <tr key={user.id} className="transition-colors hover:bg-secondary/40">
              <td className="px-4 py-3 text-sm text-foreground">{user.name}</td>
              <td className="px-4 py-3 text-sm text-muted-foreground">{user.email}</td>
              <td className="px-4 py-3 text-sm">
                <RoleBadge role={user.role} />
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {new Date(user.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3 text-right">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${user.name}`}
                  onClick={() => onEditUser(user)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${user.name}`}
                  disabled={user.role === Role.admin}
                  title={user.role === Role.admin ? "Admin accounts cannot be deleted" : undefined}
                  onClick={() => onDeleteUser(user)}
                >
                  <TrashIcon />
                </Button>
              </td>
            </tr>
          ))}

          {users?.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted-foreground">
                No users found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
