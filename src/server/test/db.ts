import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "../db/create-db";
import { env } from "../config/env";

const url = env.DATABASE_URL_TEST ?? env.DATABASE_URL;
const { db, client } = createDb(url);

/** Drizzle client bound to the isolated test database. */
export const testDb = db;
export const testClient = client;

/** Apply the latest migrations to the test database (idempotent). */
export async function applyMigrations(): Promise<void> {
  await migrate(db, { migrationsFolder: "src/server/db/migrations" });
}

const TABLES = [
  "merchant",
  "merchant_member",
  "business_profile",
  "product",
  "price",
  "customer",
  "checkout_session",
  "checkout_line_item",
  "payment",
  "webhook_endpoint",
  "webhook_delivery",
  "refund_request",
  "audit_event",
];

/** Wipe all rows so each test starts from a clean slate. */
export async function truncateAll(): Promise<void> {
  const quoted = TABLES.map((t) => `"${t}"`).join(", ");
  await db.execute(sql`TRUNCATE TABLE ${sql.raw(quoted)} CASCADE`);
}
