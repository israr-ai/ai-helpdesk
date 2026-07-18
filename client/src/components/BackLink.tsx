import { ArrowLeftIcon } from "lucide-react";
import { Link } from "@/components/ui/link";

interface BackLinkProps {
  to: string;
  children: React.ReactNode;
}

export function BackLink({ to, children }: BackLinkProps) {
  return (
    <Link to={to} variant="nav" className="flex items-center gap-1.5">
      <ArrowLeftIcon className="size-4" />
      {children}
    </Link>
  );
}
