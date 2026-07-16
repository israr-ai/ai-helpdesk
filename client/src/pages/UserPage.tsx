import { useState } from "react";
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

type UserDialogState = { mode: "create" } | { mode: "edit"; user: UserRow };

export function UserPage() {
  const [dialogState, setDialogState] = useState<UserDialogState | null>(null);

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Users</h1>
          <Button onClick={() => setDialogState({ mode: "create" })}>Create user</Button>
        </div>

        <UsersTable onEditUser={(user) => setDialogState({ mode: "edit", user })} />
      </div>

      <Dialog open={dialogState !== null} onOpenChange={(open) => !open && setDialogState(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogState?.mode === "edit" ? "Edit user" : "Create user"}</DialogTitle>
            <DialogDescription>
              {dialogState?.mode === "edit"
                ? `Update account details for ${dialogState.user.name}.`
                : "Add a new agent account."}
            </DialogDescription>
          </DialogHeader>

          {dialogState && (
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
