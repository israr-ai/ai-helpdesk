import { SparklesIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AiTagProps {
  children?: React.ReactNode;
  className?: string;
}

// The one visual marker for anything the model authored — same teal, same
// mark, wherever AI output shows up (draft replies, summaries, badges).
export function AiTag({ children = "AI", className }: AiTagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-mono text-[10px] font-medium tracking-wide text-signal-ai uppercase",
        className,
      )}
    >
      <SparklesIcon className="size-3" />
      {children}
    </span>
  );
}
