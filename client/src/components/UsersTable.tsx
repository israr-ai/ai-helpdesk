import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Role, type Role as RoleType } from "core";
import { PencilIcon, TrashIcon } from "lucide-react";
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
    return <p className="mt-6 text-sm text-red-600 dark:text-red-400">Could not load users.</p>;
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
        <thead className="bg-gray-100 dark:bg-gray-900">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Name
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Email
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Role
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Joined
            </th>
            <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-900">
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
            <tr key={user.id}>
              <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100">{user.name}</td>
              <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{user.email}</td>
              <td className="px-4 py-3 text-sm">
                <RoleBadge role={user.role} />
              </td>
              <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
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
              <td
                colSpan={5}
                className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400"
              >
                No users found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
