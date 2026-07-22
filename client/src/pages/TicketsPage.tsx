import { TicketsTable } from "@/components/TicketsTable";

export function TicketsPage() {
  // throw new Error("cliene side error");
  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Tickets</h1>

        <TicketsTable />
      </div>
    </div>
  );
}
