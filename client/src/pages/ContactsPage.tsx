import { ContactsTable } from "@/components/ContactsTable";

export function ContactsPage() {
  return (
    <div className="min-h-[calc(100svh-4rem)]">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="font-heading text-2xl font-semibold text-foreground">Contacts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone who's emailed in, derived from the tickets they've sent.
        </p>

        <ContactsTable />
      </div>
    </div>
  );
}
