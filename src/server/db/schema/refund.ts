import { pgTable, uuid, text, bigint, timestamp } from "drizzle-orm/pg-core";
import { merchant } from "./merchant";
import { payment } from "./payment";
import { refundState } from "./enums";

export const refundRequest = pgTable("refund_request", {
  id: uuid("id").defaultRandom().primaryKey(),
  merchantId: uuid("merchant_id")
    .notNull()
    .references(() => merchant.id, { onDelete: "cascade" }),
  paymentId: uuid("payment_id")
    .notNull()
    .references(() => payment.id, { onDelete: "cascade" }),
  amount: bigint("amount", { mode: "bigint" }).notNull(),
  state: refundState("state").notNull().default("requested"),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
