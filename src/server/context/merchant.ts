import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { merchant, merchantMember } from "../db/schema";

/**
 * The "current merchant" for this demo. ArcCheckout Studio has no auth yet, so
 * the merchant is resolved from the seeded data: the merchant whose team
 * includes `owner@example.com`, falling back to the first merchant in the
 * database. The returned `actorEmail` is used for audit logging.
 */
export interface CurrentMerchant {
  id: string;
  name: string;
  defaultCurrency: string;
  actorEmail: string;
}

const DEMO_ACTOR_EMAIL = "owner@example.com";

export async function requireCurrentMerchant(): Promise<CurrentMerchant> {
  let merchantId: string | undefined;

  const [member] = await db
    .select({ merchantId: merchantMember.merchantId })
    .from(merchantMember)
    .where(eq(merchantMember.email, DEMO_ACTOR_EMAIL));
  merchantId = member?.merchantId;

  if (!merchantId) {
    const [first] = await db.select({ id: merchant.id }).from(merchant).limit(1);
    merchantId = first?.id;
  }

  if (!merchantId) {
    throw new Error(
      "No merchant found. Run `pnpm db:migrate && pnpm db:seed` to create the demo merchant.",
    );
  }

  const [row] = await db
    .select()
    .from(merchant)
    .where(eq(merchant.id, merchantId));
  if (!row) {
    throw new Error("Current merchant not found");
  }

  return {
    id: row.id,
    name: row.name,
    defaultCurrency: row.defaultCurrency,
    actorEmail: DEMO_ACTOR_EMAIL,
  };
}