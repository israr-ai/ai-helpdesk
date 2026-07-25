import { Role } from "core";
import {
  ContactIcon,
  LayoutDashboardIcon,
  MailIcon,
  TicketIcon,
  UserCogIcon,
  type LucideIcon,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useSession } from "../lib/auth-client";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  roles?: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboardIcon, end: true },
  { to: "/user", label: "Users", icon: UserCogIcon, roles: [Role.admin] },
  { to: "/tickets", label: "Tickets", icon: TicketIcon },
  { to: "/contacts", label: "Contacts", icon: ContactIcon },
  { to: "/emails", label: "Email", icon: MailIcon },
];

function SidebarNav({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const { data: session } = useSession();
  if (!session) return null;

  return (
    <nav className={cn("flex flex-col gap-1 p-3", className)}>
      {NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(session.user.role)).map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-accent text-signal-ai"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )
          }
        >
          <item.icon className="size-4 shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const { data: session } = useSession();
  if (!session) return null;

  return (
    <>
      <aside className="sticky top-16 hidden h-[calc(100svh-4rem)] w-60 shrink-0 border-r border-sidebar-border bg-sidebar md:block">
        <SidebarNav />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={onMobileClose} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-64 border-r border-sidebar-border bg-sidebar shadow-xl">
            <SidebarNav onNavigate={onMobileClose} />
          </div>
        </div>
      )}
    </>
  );
}
