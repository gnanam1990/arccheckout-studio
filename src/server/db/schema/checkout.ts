import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  jsonb,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { merchant } from "./merchant";
import { price } from "./catalog";
import { customer } from "./customer";
import { checkoutSessionState } from "./enums";

export const checkoutSession = pgTable(
  "checkout_session",
  {
    // Server-generated internal session identifier.
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id")
      .notNull()
      .references(() => merchant.id, { onDelete: "cascade" }),
    // SHA-256 hash of the public checkout token. Used for O(1) public lookups
    // without exposing the raw token in indexes.
    publicTokenHash: text("public_token_hash").notNull().unique(),
    // The raw public checkout token, stored so the merchant dashboard can
    // reconstruct the shareable /checkout/[token] URL for an existing session.
    // Nullable for legacy rows; new sessions always populate it. The capability
    // URL never reveals database IDs.
    publicToken: text("public_token").unique(),
    state: checkoutSessionState("state").notNull().default("draft"),
    // Immutable snapshots captured at open time.
    merchantSnapshot: jsonb("merchant_snapshot").notNull(),
    productSnapshot: jsonb("product_snapshot").notNull(),
    priceSnapshot: jsonb("price_snapshot").notNull(),
    // Customer fields (optional until checkout is opened).
    customerEmail: text("customer_email"),
    customerName: text("customer_name"),
    customerId: uuid("customer_id").references(() => customer.id, {
      onDelete: "set null",
    }),
    // All money fields are integer base units.
    subtotal: bigint("subtotal", { mode: "bigint" }).notNull(),
    discount: bigint("discount", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    tax: bigint("tax", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    total: bigint("total", { mode: "bigint" }).notNull(),
    amountPaid: bigint("amount_paid", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    amountDue: bigint("amount_due", { mode: "bigint" }).notNull(),
    successUrl: text("success_url"),
    cancelUrl: text("cancel_url"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    paymentMemo: text("payment_memo"),
    arcNetwork: text("arc_network").notNull().default("testnet"),
    payoutWalletSnapshot: text("payout_wallet_snapshot"),
    // Set when the session moves to "open"; values are immutable thereafter.
    openedAt: timestamp("opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("checkout_session_token_hash_unique").on(t.publicTokenHash),
  ],
);

export const checkoutLineItem = pgTable("checkout_line_item", {
  id: uuid("id").defaultRandom().primaryKey(),
  checkoutSessionId: uuid("checkout_session_id")
    .notNull()
    .references(() => checkoutSession.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull(),
  // Restrict deletion: a referenced price must never disappear.
  priceId: uuid("price_id")
    .notNull()
    .references(() => price.id, { onDelete: "restrict" }),
  productSnapshot: jsonb("product_snapshot").notNull(),
  priceSnapshot: jsonb("price_snapshot").notNull(),
  unitAmount: bigint("unit_amount", { mode: "bigint" }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  lineTotal: bigint("line_total", { mode: "bigint" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
