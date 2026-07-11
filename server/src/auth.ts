import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { Role } from "./generated/prisma/client";
import { prisma } from "./db";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  trustedOrigins: [process.env.CLIENT_URL!],
  user: {
    additionalFields: {
      role: {
        type: Object.values(Role),
        required: true,
        input: false,
      },
    },
  },
});
