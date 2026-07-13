import { eq } from "drizzle-orm";
import { merchant, merchantMember, businessProfile } from "../db/schema";
import type { MerchantRole } from "../db/schema/enums";
import type { Database } from "../db/client";
import { ConflictError, NotFoundError } from "../domain/errors";
import { recordAudit } from "./audit";
import { isUniqueViolation } from "./util";

export interface CreateMerchantInput {
  name: string;
  defaultCurrency?: string;
  actorEmail?: string;
}

export async function createMerchant(db: Database, input: CreateMerchantInput) {
  const [row] = await db
    .insert(merchant)
    .values({
      name: input.name,
      defaultCurrency: input.defaultCurrency ?? "USD",
    })
    .returning();

  if (!row) throw new Error("Failed to create merchant");
  await recordAudit(db, {
    merchantId: row.id,
    actor: input.actorEmail ?? "system",
    action: "create",
    entityType: "merchant",
    entityId: row.id,
    payload: { name: row.name },
  });
  return row;
}

export async function getMerchant(db: Database, merchantId: string) {
  const [row] = await db
    .select()
    .from(merchant)
    .where(eq(merchant.id, merchantId));
  if (!row) throw new NotFoundError("Merchant not found");
  return row;
}

export async function updateMerchant(
  db: Database,
  merchantId: string,
  patch: { name?: string; defaultCurrency?: string },
  actorEmail?: string,
) {
  await getMerchant(db, merchantId);
  const [row] = await db
    .update(merchant)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(merchant.id, merchantId))
    .returning();
  if (!row) throw new NotFoundError("Merchant not found");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "update",
    entityType: "merchant",
    entityId: row.id,
    payload: patch,
  });
  return row;
}

export interface AddMemberInput {
  email: string;
  role: MerchantRole;
}

export async function addMember(
  db: Database,
  merchantId: string,
  input: AddMemberInput,
) {
  try {
    const [row] = await db
      .insert(merchantMember)
      .values({
        merchantId,
        email: input.email,
        role: input.role,
      })
      .returning();
    if (!row) throw new Error("Failed to add member");
    await recordAudit(db, {
      merchantId,
      actor: input.email,
      action: "create",
      entityType: "merchant_member",
      entityId: row.id,
      payload: { role: input.role },
    });
    return row;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("Member with this email already exists");
    }
    throw error;
  }
}

export async function listMembers(db: Database, merchantId: string) {
  return db
    .select()
    .from(merchantMember)
    .where(eq(merchantMember.merchantId, merchantId));
}

export interface BusinessProfileInput {
  businessName?: string;
  supportEmail?: string;
  website?: string;
  brandColor?: string;
  logoUrl?: string;
}

/** Insert or update the single business profile for a merchant. */
export async function upsertBusinessProfile(
  db: Database,
  merchantId: string,
  input: BusinessProfileInput,
  actorEmail?: string,
) {
  const [existing] = await db
    .select()
    .from(businessProfile)
    .where(eq(businessProfile.merchantId, merchantId));

  if (existing) {
    const [row] = await db
      .update(businessProfile)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(businessProfile.id, existing.id))
      .returning();
    if (!row) throw new Error("Failed to update business profile");
    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "update",
      entityType: "business_profile",
      entityId: row.id,
      payload: input,
    });
    return row;
  }

  const [row] = await db
    .insert(businessProfile)
    .values({ merchantId, ...input })
    .returning();
  if (!row) throw new Error("Failed to create business profile");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "create",
    entityType: "business_profile",
    entityId: row.id,
    payload: input,
  });
  return row;
}

export async function getBusinessProfile(db: Database, merchantId: string) {
  const [row] = await db
    .select()
    .from(businessProfile)
    .where(eq(businessProfile.merchantId, merchantId));
  return row ?? null;
}
