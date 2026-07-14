import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { merchant } from "./merchant";

/**
 * Product and Price live in the same module because they reference each other
 * (a product points at a default price, and a price belongs to a product).
 */
export const product = pgTable(
  "product",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id")
      .notNull()
      .references(() => merchant.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    active: boolean("active").notNull().default(true),
    archived: boolean("archived").notNull().default(false),
    imageUrl: text("image_url"),
    metadata: jsonb("metadata").notNull().default({}),
    // Plain uuid rather than a `.references(-> price)` FK: price already has a
    // cascading FK back to product, so a bidirectional DB FK would create a
    // circular type dependency. Integrity is enforced in the repositories
    // (setDefaultPrice validates the price belongs to this product).
    defaultPriceId: uuid("default_price_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("product_merchant_slug_unique").on(t.merchantId, t.slug)],
);

export const price = pgTable(
  "price",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id")
      .notNull()
      .references(() => merchant.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    currency: text("currency").notNull(),
    tokenSymbol: text("token_symbol").notNull(),
    tokenDecimals: integer("token_decimals").notNull(),
    // Money is always stored as integer base units. Never floating point.
    unitAmount: bigint("unit_amount", { mode: "bigint" }).notNull(),
    active: boolean("active").notNull().default(true),
    // Only one-time billing is supported for now.
    billingType: text("billing_type").notNull().default("one_time"),
    // Set once a checkout session references this price; makes it immutable.
    locked: boolean("locked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Prevent duplicate active prices with identical product, amount, currency,
    // and token. Different tokens (e.g. USDC vs USDT) with the same amount are
    // allowed; only an exact active duplicate is rejected.
    uniqueIndex("price_active_product_currency_token_amount_unique")
      .on(t.productId, t.currency, t.tokenSymbol, t.unitAmount)
      .where(sql`"price"."active" = true`),
    index("price_product_idx").on(t.productId),
  ],
);
