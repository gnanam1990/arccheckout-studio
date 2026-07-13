import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { merchant } from "./merchant";

export const auditEvent = pgTable(
  "audit_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id").references(() => merchant.id, {
      onDelete: "set null",
    }),
    // Who performed the action (member email or "system").
    actor: text("actor").notNull(),
    // create, update, archive, open, cancel, expire, complete, fail, ...
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    payload: jsonb("payload").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_event_merchant_idx").on(t.merchantId),
    index("audit_event_entity_idx").on(t.entityType, t.entityId),
  ],
);
