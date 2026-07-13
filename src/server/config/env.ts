import { config } from "dotenv";
import { z } from "zod";

// Load variables from .env when present (e.g. local scripts/tests). In
// production and CI, real environment variables take precedence.
config();

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .url("DATABASE_URL must be a valid postgres connection string"),
  DATABASE_URL_TEST: z
    .string()
    .url("DATABASE_URL_TEST must be a valid postgres connection string")
    .optional(),
  ARC_NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join(", ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

export const env = parseEnv();
