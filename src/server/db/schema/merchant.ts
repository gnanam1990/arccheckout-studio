import {
  pgTable,
  uuid,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { merchantRole } from "./enums";

export const merchant = pgTable("merchant", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  defaultCurrency: text("default_currency").notNull().default("USD"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const merchantMember = pgTable(
  "merchant_member",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id")
      .notNull()
      .references(() => merchant.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: merchantRole("role").notNull().default("viewer"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("merchant_member_merchant_email_unique").on(
      t.merchantId,
      t.email,
    ),
  ],
);

export const businessProfile = pgTable(
  "business_profile",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    merchantId: uuid("merchant_id")
      .notNull()
      .references(() => merchant.id, { onDelete: "cascade" }),
    businessName: text("business_name"),
    supportEmail: text("support_email"),
    website: text("website"),
    brandColor: text("brand_color"),
    logoUrl: text("logo_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("business_profile_merchant_unique").on(t.merchantId)],
);
