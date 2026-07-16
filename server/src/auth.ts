import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { Role } from "./generated/prisma/client";
import { prisma } from "./db";

if (!process.env.CLIENT_URL) {
  throw new Error("CLIENT_URL environment variable is required");
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, disableSignUp: false },
  trustedOrigins: [process.env.CLIENT_URL],
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
  },
  user: {
    additionalFields: {
      role: {
        type: Object.values(Role),
        required: true,
        input: false,
        defaultValue: "agent" satisfies Role,
      },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { deletedAt: true },
          });

          if (user?.deletedAt) {
            throw new APIError("FORBIDDEN", {
              message: "This account has been deleted.",
            });
          }
        },
      },
    },
  },
});
