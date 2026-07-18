import type { ReactNode } from "react";
import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ErrorMessageProps {
  children: ReactNode;
  icon?: boolean;
  className?: string;
}

export function ErrorMessage({ children, icon = false, className }: ErrorMessageProps) {
  return (
    <Alert variant="destructive" className={className}>
      {icon && <AlertCircleIcon />}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
