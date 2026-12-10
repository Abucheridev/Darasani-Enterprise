import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getDb } from "@/lib/db/client";
import * as dbSchema from "@/lib/db/schema";
import { authAccounts, authSessions, authVerifications, users } from "@/lib/db/schema";

const appUrl = process.env.BETTER_AUTH_URL || "https://darasani-enterprise.onrender.com";
const secret = process.env.BETTER_AUTH_SECRET;

if (!secret || secret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must be configured with at least 32 characters.");
}

export const auth = betterAuth({
  appName: "Darasani Enterprise",
  baseURL: appUrl,
  secret,
  trustedOrigins: [appUrl],
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      ...dbSchema,
      users,
      auth_sessions: authSessions,
      auth_accounts: authAccounts,
      auth_verifications: authVerifications,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    modelName: "users",
    fields: { name: "fullName", image: "imageUrl" },
  },
  session: {
    modelName: "auth_sessions",
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  account: { modelName: "auth_accounts" },
  verification: { modelName: "auth_verifications" },
  advanced: {
    database: { generateId: "uuid" },
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  rateLimit: { enabled: true, window: 60, max: 100 },
});
