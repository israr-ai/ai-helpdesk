import { MenuIcon } from "lucide-react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { signOut, useSession } from "../lib/auth-client";
import { ThemeToggle } from "./ThemeToggle";

interface NavBarProps {
  onMenuClick: () => void;
}

export function NavBar({ onMenuClick }: NavBarProps) {
  const navigate = useNavigate();
  const { data: session } = useSession();

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  if (!session) return null;

  const initial = session.user.name.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open menu"
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground md:hidden"
          >
            <MenuIcon className="size-5" />
          </button>

          <RouterLink
            to="/"
            className="flex items-center gap-2 font-heading text-sm font-semibold tracking-[0.2em] text-foreground uppercase"
          >
            <span className="size-2 rounded-full bg-signal-urgent" aria-hidden="true" />
            Helpdesk
          </RouterLink>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2.5 sm:flex">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary font-heading text-sm font-medium text-foreground ring-1 ring-border">
              {initial}
            </div>
            <span className="text-sm font-medium text-foreground">{session.user.name}</span>
          </div>

          <ThemeToggle />

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
