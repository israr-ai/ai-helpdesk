import { useState } from "react";
import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

interface DeleteUserDialogUser {
  id: string;
  name: string;
}

interface DeleteUserDialogProps {
  user: DeleteUserDialogUser;
  onSuccess: () => void;
  onCancel: () => void;
}

export function DeleteUserDialog({ user, onSuccess, onCancel }: DeleteUserDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const deleteUser = useMutation({
    mutationFn: () => axios.delete(`/api/users/${user.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onSuccess();
    },
    onError: (err) => {
      const message = axios.isAxiosError(err) ? err.response?.data?.error : undefined;
      setError(message ?? "Could not delete user");
    },
  });

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={deleteUser.isPending}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          onClick={() => {
            setError(null);
            deleteUser.mutate();
          }}
          disabled={deleteUser.isPending}
        >
          {deleteUser.isPending ? "Deleting..." : "Delete user"}
        </Button>
      </DialogFooter>
    </div>
  );
}
