import { Role } from "core";
import { NavLink, Link as RouterLink, useNavigate } from "react-router-dom";
import { signOut, useSession } from "../lib/auth-client";
import { Link, linkVariants } from "./ui/link";

export function NavBar() {
  const navigate = useNavigate();
  const { data: session } = useSession();

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  if (!session) return null;

  const initial = session.user.name.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <RouterLink
            to="/"
            className="text-lg font-semibold text-gray-900 dark:text-gray-100"
          >
            Helpdesk
          </RouterLink>

          <NavLink
            to="/tickets"
            className={({ isActive }) => linkVariants({ variant: isActive ? "navActive" : "nav" })}
          >
            Tickets
          </NavLink>

          {session.user.role === Role.admin && (
            <Link to="/user" variant="nav">
              Users
            </Link>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-900 text-sm font-medium text-white dark:bg-gray-100 dark:text-gray-900">
              {initial}
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              {session.user.name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
