import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "../lib/auth-client";

const quickLinks = [
  {
    title: "Tickets",
    description: "View, triage, and respond to support tickets.",
  },
  {
    title: "Agents",
    description: "Manage agent accounts and permissions.",
  },
  {
    title: "Knowledge Base",
    description: "Articles used to power AI-suggested replies.",
  },
];

export function HomePage() {
  const { data: session } = useSession();
  const { data: health, isPending, isError } = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const res = await axios.get<{ status: string }>("/api/health");
      return res.data;
    },
  });

  const apiStatus = isPending
    ? "Checking API..."
    : isError
      ? "API unreachable"
      : `API status: ${health.status}`;

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
          Welcome back, {session?.user.name}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{apiStatus}</p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((link) => (
            <div
              key={link.title}
              className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-medium text-gray-900 dark:text-gray-100">
                  {link.title}
                </h2>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                  Coming soon
                </span>
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                {link.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
