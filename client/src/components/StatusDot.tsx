import { STATUS_META } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";
import type { TicketStatus } from "core";

interface StatusDotProps {
  status: TicketStatus;
  size?: "xs" | "sm";
  className?: string;
}

const SIZE_CLASSNAME: Record<"xs" | "sm", string> = {
  xs: "size-1.5",
  sm: "size-2",
};

// A signal dot: a steady dot for settled states, a radar-blip pulse for the
// two states actively changing (new → awaiting triage, processing → AI is
// working it) so the queue reads at a glance like a live console, not a list.
export function StatusDot({ status, size = "sm", className }: StatusDotProps) {
  const meta = STATUS_META[status];
  const sizeClassName = SIZE_CLASSNAME[size];

  return (
    <span className={cn("relative inline-flex", sizeClassName, className)}>
      {meta.live && (
        <span
          className={cn(
            "absolute inline-flex size-full animate-ping rounded-full opacity-60",
            meta.dotClassName,
          )}
        />
      )}
      <span className={cn("relative inline-flex rounded-full", sizeClassName, meta.dotClassName)} />
    </span>
  );
}
