import "server-only";

import { z } from "zod";

import { databaseUrlSchema } from "@/lib/database-url";
import { originSchema } from "@/lib/origin";

/** From an earlier .env.example. It is public, so it protects nothing. */
const PLACEHOLDER_SECRET = "replace-with-at-least-32-random-characters";

const envSchema = z.object({
  DATABASE_URL: databaseUrlSchema,
  BETTER_AUTH_SECRET: z
    .string()
    .trim()
    .min(32)
    .refine((value) => value !== PLACEHOLDER_SECRET),
  BETTER_AUTH_URL: originSchema,
});

/** Stops a misconfigured server, naming the variables but not their values. */
export function checkEnvironment() {
  const result = envSchema.safeParse(process.env);
  if (result.success) return;
  const names = result.error.issues.map((issue) => issue.path.join("."));
  console.error(`Missing or invalid environment variables: ${names.join(", ")}`);
  process.exit(1);
}
