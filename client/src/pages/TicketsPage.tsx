import { TicketsTable } from "@/components/TicketsTable";

export function TicketsPage() {
  // throw new Error("cliene side error");
  return (
    <div className="min-h-[calc(100svh-4rem)]">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="font-heading text-2xl font-semibold text-foreground">Tickets</h1>

        <TicketsTable />
      </div>
    </div>
  );
}
