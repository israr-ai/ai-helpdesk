import { zodResolver } from "@hookform/resolvers/zod";
import { createUserSchema, updateUserSchema, type CreateUserInput, type UpdateUserInput } from "core";
import { useState } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UserFormUser {
  id: string;
  name: string;
  email: string;
}

interface UserFormProps {
  user?: UserFormUser;
  onSuccess: () => void;
}

export function UserForm({ user, onSuccess }: UserFormProps) {
  const isEditing = Boolean(user);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserInput | UpdateUserInput>({
    resolver: zodResolver(isEditing ? updateUserSchema : createUserSchema),
    defaultValues: { name: user?.name ?? "", email: user?.email ?? "", password: "" },
  });

  const saveUser = useMutation({
    mutationFn: (values: CreateUserInput | UpdateUserInput) =>
      isEditing ? axios.put(`/api/users/${user!.id}`, values) : axios.post("/api/users", values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      reset();
      onSuccess();
    },
    onError: (err) => {
      const message = axios.isAxiosError(err) ? err.response?.data?.error : undefined;
      setError(message ?? (isEditing ? "Could not update user" : "Could not create user"));
    },
  });

  function onSubmit(values: CreateUserInput | UpdateUserInput) {
    setError(null);
    saveUser.mutate(values);
  }

  const pending = isSubmitting || saveUser.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="user-name">Name</Label>
        <Input id="user-name" type="text" autoComplete="off" {...register("name")} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="user-email">Email</Label>
        <Input id="user-email" type="email" autoComplete="off" {...register("email")} />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="user-password">Password</Label>
        <Input
          id="user-password"
          type="password"
          autoComplete="new-password"
          {...register("password")}
        />
        {isEditing && (
          <p className="text-sm text-muted-foreground">Leave blank to keep the current password.</p>
        )}
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {isEditing
            ? pending
              ? "Saving..."
              : "Save changes"
            : pending
              ? "Creating..."
              : "Create user"}
        </Button>
      </DialogFooter>
    </form>
  );
}
