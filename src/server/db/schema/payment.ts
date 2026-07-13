import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  timestamp,
} from "drizzle-orm/pg-core";
import { merchant } from "./merchant";
import { checkoutSession } from "./checkout";
import { customer } from "./customer";
import { paymentState } from "./enums";

export const payment = pgTable("payment", {
  id: uuid("id").defaultRandom().primaryKey(),
  merchantId: uuid("merchant_id")
    .notNull()
    .references(() => merchant.id, { onDelete: "cascade" }),
  checkoutSessionId: uuid("checkout_session_id").references(
    () => checkoutSession.id,
    { onDelete: "set null" },
  ),
  customerId: uuid("customer_id").references(() => customer.id, {
    onDelete: "set null",
  }),
  state: paymentState("state").notNull().default("pending"),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  currency: text("currency").notNull(),
  tokenSymbol: text("token_symbol").notNull(),
  tokenDecimals: integer("token_decimals").notNull(),
  arcNetwork: text("arc_network").notNull().default("testnet"),
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
