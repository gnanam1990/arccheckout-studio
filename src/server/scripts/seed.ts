import { sql } from "drizzle-orm";
import { db, client, type Database } from "../db/client";
import { customer } from "../db/schema";
import * as merchants from "../repositories/merchants";
import * as products from "../repositories/products";
import * as prices from "../repositories/prices";
import * as checkoutSessions from "../repositories/checkout-sessions";

const USDC = 6;

/** Reset all tables so the seed is idempotent. */
async function reset(db: Database) {
  await db.execute(
    sql`TRUNCATE TABLE "merchant", "merchant_member", "business_profile",
        "product", "price", "customer", "checkout_session",
        "checkout_line_item", "payment", "webhook_endpoint",
        "webhook_delivery", "refund_request", "audit_event" CASCADE`,
  );
}

async function main() {
  await reset(db);
  console.log("→ Seeding ArcCheckout Studio…");

  const merchant = await merchants.createMerchant(db, {
    name: "Acme Store",
    defaultCurrency: "USD",
    actorEmail: "owner@example.com",
  });
  const merchantId = merchant.id;

  await merchants.upsertBusinessProfile(
    db,
    merchantId,
    {
      businessName: "Acme Store",
      supportEmail: "support@example.com",
      website: "https://example.com",
      brandColor: "#6d5ef6",
    },
    "owner@example.com",
  );

  // Two team members.
  await merchants.addMember(db, merchantId, {
    email: "owner@example.com",
    role: "owner",
  });
  await merchants.addMember(db, merchantId, {
    email: "admin@example.com",
    role: "admin",
  });

  // Three customers.
  const customerEmails = [
    "alice@example.com",
    "bob@example.com",
    "carol@example.com",
  ];
  const customerIds = new Map<string, string>();
  for (const email of customerEmails) {
    const [row] = await db
      .insert(customer)
      .values({ merchantId, email, name: email.split("@")[0] })
      .returning();
    if (!row) throw new Error("Failed to seed customer");
    customerIds.set(email, row.id);
  }

  // Five products.
  const productNames = [
    "Pro plan",
    "Starter plan",
    "Team plan",
    "Credit pack",
    "Annual subscription",
  ];
  const productIds: string[] = [];
  for (const name of productNames) {
    const product = await products.createProduct(
      db,
      merchantId,
      {
        name,
        description: `${name} for Acme Store.`,
        metadata: { tier: "demo" },
      },
      "admin@example.com",
    );
    productIds.push(product.id);
  }

  // Seven prices across the products.
  const priceSpecs: Array<{
    productIndex: number;
    currency: string;
    tokenSymbol: string;
    unitAmount: bigint;
  }> = [
    {
      productIndex: 0,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 12_000_000n,
    },
    {
      productIndex: 0,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 120_000_000n,
    },
    {
      productIndex: 1,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 5_000_000n,
    },
    {
      productIndex: 2,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 24_000_000n,
    },
    {
      productIndex: 3,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 9_900_000n,
    },
    {
      productIndex: 4,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 99_000_000n,
    },
    {
      productIndex: 3,
      currency: "USD",
      tokenSymbol: "USDC",
      unitAmount: 49_500_000n,
    },
  ];
  const priceIds: string[] = [];
  for (const spec of priceSpecs) {
    const price = await prices.createPrice(
      db,
      merchantId,
      {
        productId: productIds[spec.productIndex]!,
        currency: spec.currency,
        tokenSymbol: spec.tokenSymbol,
        tokenDecimals: USDC,
        unitAmount: spec.unitAmount,
      },
      "admin@example.com",
    );
    priceIds.push(price.id);
  }

  // Set a default price on each product (the first price defined for it).
  for (const [index, productId] of productIds.entries()) {
    const matchIndex = priceSpecs.findIndex(
      (spec) => spec.productIndex === index,
    );
    if (matchIndex !== -1) {
      await products.setDefaultPrice(
        db,
        merchantId,
        productId,
        priceIds[matchIndex]!,
        "admin@example.com",
      );
    }
  }

  // Six checkout sessions in mixed states.
  const states: Array<{
    state: "draft" | "open" | "expired" | "completed" | "cancelled" | "failed";
    priceIndex: number;
    customer?: string;
    discount?: bigint;
    tax?: bigint;
  }> = [
    { state: "draft", priceIndex: 0, customer: "alice@example.com" },
    { state: "draft", priceIndex: 2 },
    {
      state: "open",
      priceIndex: 1,
      customer: "bob@example.com",
      tax: 600_000n,
    },
    { state: "expired", priceIndex: 3 },
    {
      state: "completed",
      priceIndex: 5,
      customer: "carol@example.com",
      discount: 1_000_000n,
    },
    { state: "cancelled", priceIndex: 4 },
  ];

  let sampleToken: string | null = null;
  for (const [index, spec] of states.entries()) {
    const productId = productIds[priceSpecs[spec.priceIndex]!.productIndex]!;
    const priceId = priceIds[spec.priceIndex]!;
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60);

    const { session, publicToken } =
      await checkoutSessions.createCheckoutSession(
        db,
        merchantId,
        {
          productId,
          priceId,
          quantity: 1,
          customerEmail: spec.customer,
          customerName: spec.customer?.split("@")[0],
          customerId: spec.customer
            ? customerIds.get(spec.customer)
            : undefined,
          successUrl: "https://example.com/success",
          cancelUrl: "https://example.com/cancel",
          expiresAt,
          discount: spec.discount,
          tax: spec.tax,
          payoutWalletSnapshot: `0x${"1".repeat(40)}`,
        },
        "admin@example.com",
      );

    if (spec.state !== "draft") {
      await checkoutSessions.openCheckoutSession(
        db,
        merchantId,
        session.id,
        "admin@example.com",
      );
    }
    if (spec.state === "expired") {
      await checkoutSessions.expireCheckoutSession(
        db,
        merchantId,
        session.id,
        "admin@example.com",
      );
    } else if (spec.state === "completed") {
      await checkoutSessions.completeCheckoutSession(
        db,
        merchantId,
        session.id,
        "admin@example.com",
      );
    } else if (spec.state === "cancelled") {
      await checkoutSessions.cancelCheckoutSession(
        db,
        merchantId,
        session.id,
        "admin@example.com",
      );
    } else if (spec.state === "failed") {
      await checkoutSessions.failCheckoutSession(
        db,
        merchantId,
        session.id,
        "admin@example.com",
      );
    }

    if (index === 0) sampleToken = publicToken;
  }

  console.log("✓ Seed complete");
  console.log(
    "  1 merchant · 2 members · 5 products · 7 prices · 3 customers · 6 checkout sessions",
  );
  if (sampleToken) console.log(`  sample public token: ${sampleToken}`);
}

main()
  .then(() => client.end())
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await client.end();
    process.exit(1);
  });
