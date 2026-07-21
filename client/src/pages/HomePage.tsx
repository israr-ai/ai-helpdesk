import { DashboardStats } from "../components/DashboardStats";
import { TicketsPerDayChart } from "../components/TicketsPerDayChart";
import { useSession } from "../lib/auth-client";

export function HomePage() {
  const { data: session } = useSession();

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
          Welcome back, {session?.user.name}
        </h1>

        <div className="mt-8">
          <DashboardStats />
        </div>

        <div className="mt-8">
          <TicketsPerDayChart />
        </div>
      </div>
    </div>
  );
}
