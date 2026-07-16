import type { ReactNode } from "react";
import { type Role } from "core";
import { Navigate } from "react-router-dom";
import { useSession } from "../lib/auth-client";

export function RequireAuth({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: Array<Role>;
}) {
  const { data: session, isPending } = useSession();

  if (isPending) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(session.user.role)) return <Navigate to="/" replace />;

  return children;
}
