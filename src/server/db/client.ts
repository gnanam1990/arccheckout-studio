import { type Sql } from "postgres";
import { env } from "../config/env";
import { createDb, type Database } from "./create-db";

export type { Database } from "./create-db";
export { createDb } from "./create-db";

const primary = createDb(env.DATABASE_URL);

/** Shared client for the application database (dev/prod). */
export const db: Database = primary.db;
export const client: Sql = primary.client;
