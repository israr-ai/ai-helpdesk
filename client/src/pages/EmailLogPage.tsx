import { EmailLogTable } from "@/components/EmailLogTable";

export function EmailLogPage() {
  return (
    <div className="min-h-[calc(100svh-4rem)]">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="font-heading text-2xl font-semibold text-foreground">Email</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every inbound message and outbound reply, in one timeline.
        </p>

        <EmailLogTable />
      </div>
    </div>
  );
}
