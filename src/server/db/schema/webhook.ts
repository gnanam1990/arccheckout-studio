import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { merchant } from "./merchant";
import { webhookDeliveryStatus } from "./enums";

export const webhookEndpoint = pgTable("webhook_endpoint", {
  id: uuid("id").defaultRandom().primaryKey(),
  merchantId: uuid("merchant_id")
    .notNull()
    .references(() => merchant.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  // Store only a hash of the signing secret, never the raw secret.
  secretHash: text("secret_hash").notNull(),
  active: boolean("active").notNull().default(true),
  events: jsonb("events").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const webhookDelivery = pgTable("webhook_delivery", {
  id: uuid("id").defaultRandom().primaryKey(),
  endpointId: uuid("endpoint_id")
    .notNull()
    .references(() => webhookEndpoint.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  status: webhookDeliveryStatus("status").notNull().default("pending"),
  attemptCount: integer("attempt_count").notNull().default(0),
  responseCode: integer("response_code"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
