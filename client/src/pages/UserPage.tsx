import { useState } from "react";
import { DeleteUserDialog } from "@/components/DeleteUserDialog";
import { UserForm } from "@/components/UserForm";
import { UsersTable, type UserRow } from "@/components/UsersTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type UserDialogState =
  | { mode: "create" }
  | { mode: "edit"; user: UserRow }
  | { mode: "delete"; user: UserRow };

export function UserPage() {
  const [dialogState, setDialogState] = useState<UserDialogState | null>(null);

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Users</h1>
          <Button onClick={() => setDialogState({ mode: "create" })}>Create user</Button>
        </div>

        <UsersTable
          onEditUser={(user) => setDialogState({ mode: "edit", user })}
          onDeleteUser={(user) => setDialogState({ mode: "delete", user })}
        />
      </div>

      <Dialog open={dialogState !== null} onOpenChange={(open) => !open && setDialogState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogState?.mode === "edit"
                ? "Edit user"
                : dialogState?.mode === "delete"
                  ? "Delete user"
                  : "Create user"}
            </DialogTitle>
            <DialogDescription>
              {dialogState?.mode === "edit"
                ? `Update account details for ${dialogState.user.name}.`
                : dialogState?.mode === "delete"
                  ? `Are you sure you want to delete ${dialogState.user.name}?`
                  : "Add a new agent account."}
            </DialogDescription>
          </DialogHeader>

          {dialogState?.mode === "delete" && (
            <DeleteUserDialog
              user={dialogState.user}
              onSuccess={() => setDialogState(null)}
              onCancel={() => setDialogState(null)}
            />
          )}

          {dialogState && dialogState.mode !== "delete" && (
            <UserForm
              user={dialogState.mode === "edit" ? dialogState.user : undefined}
              onSuccess={() => setDialogState(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
