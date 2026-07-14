import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { price as priceTable } from "../../db/schema";
import { testDb, truncateAll } from "../../test/db";
import * as merchants from "../merchants";
import * as products from "../products";
import * as prices from "../prices";
import * as checkoutSessions from "../checkout-sessions";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
} from "../../domain/errors";

const USDC = 6;

beforeEach(async () => {
  await truncateAll();
});

async function newMerchant(name = "Acme Store") {
  return merchants.createMerchant(testDb, {
    name,
    actorEmail: "owner@example.com",
  });
}

async function newProduct(merchantId: string, name = "Pro plan") {
  return products.createProduct(testDb, merchantId, {
    name,
    description: "desc",
    metadata: { tier: "demo" },
  });
}

async function newPrice(
  merchantId: string,
  productId: string,
  unitAmount = 12_000_000n,
  tokenSymbol = "USDC",
) {
  return prices.createPrice(testDb, merchantId, {
    productId,
    currency: "USD",
    tokenSymbol,
    tokenDecimals: USDC,
    unitAmount,
  });
}

describe("product slug uniqueness", () => {
  it("rejects a duplicate slug within the same merchant", async () => {
    const merchant = await newMerchant();
    await newProduct(merchant.id, "Pro plan");
    await expect(newProduct(merchant.id, "Pro plan")).rejects.toThrow(
      ConflictError,
    );
  });

  it("allows the same slug across different merchants", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const p1 = await newProduct(a.id, "Pro plan");
    const p2 = await newProduct(b.id, "Pro plan");
    expect(p1.slug).toBe("pro-plan");
    expect(p2.slug).toBe("pro-plan");
    expect(p1.id).not.toBe(p2.id);
  });

  it("rejects a slug collision on update", async () => {
    const merchant = await newMerchant();
    const p1 = await newProduct(merchant.id, "Pro plan");
    await newProduct(merchant.id, "Starter plan");
    await expect(
      products.updateProduct(testDb, merchant.id, p1.id, { slug: "starter-plan" }),
    ).rejects.toThrow(ConflictError);
  });
});

describe("product duplication", () => {
  it("creates a copy with a unique slug, copies prices, and re-points the default", async () => {
    const merchant = await newMerchant();
    const src = await newProduct(merchant.id, "Pro plan");
    const price1 = await newPrice(merchant.id, src.id, 12_000_000n);
    await newPrice(merchant.id, src.id, 24_000_000n);
    await products.setDefaultPrice(testDb, merchant.id, src.id, price1.id);

    const copy = await products.duplicateProduct(testDb, merchant.id, src.id);
    expect(copy.name).toBe("Pro plan (copy)");
    expect(copy.slug).toBe("pro-plan-copy");
    expect(copy.id).not.toBe(src.id);

    const copyPrices = await prices.listPricesForProduct(
      testDb,
      merchant.id,
      copy.id,
    );
    expect(copyPrices).toHaveLength(2);
    expect(copyPrices.map((p) => p.unitAmount).sort()).toEqual([
      12_000_000n,
      24_000_000n,
    ]);

    // The copy's default price mirrors the source's default (same amount).
    const defaultPrice = copyPrices.find((p) => p.id === copy.defaultPriceId);
    expect(defaultPrice?.unitAmount).toBe(12_000_000n);
  });

  it("produces a unique slug when duplicating twice", async () => {
    const merchant = await newMerchant();
    const src = await newProduct(merchant.id, "Pro plan");
    const copy1 = await products.duplicateProduct(testDb, merchant.id, src.id);
    const copy2 = await products.duplicateProduct(testDb, merchant.id, src.id);
    expect(copy1.slug).not.toBe(copy2.slug);
    expect(new Set([src.slug, copy1.slug, copy2.slug]).size).toBe(3);
  });

  it("enforces merchant ownership on the source", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const src = await newProduct(a.id, "Pro plan");
    await expect(products.duplicateProduct(testDb, b.id, src.id)).rejects.toThrow(
      NotFoundError,
    );
  });
});

describe("product archive rules", () => {
  it("cannot archive an already-archived product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await products.archiveProduct(testDb, merchant.id, product.id);
    await expect(
      products.archiveProduct(testDb, merchant.id, product.id),
    ).rejects.toThrow(InvalidStateError);
  });

  it("cannot activate or set active on an archived product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await products.archiveProduct(testDb, merchant.id, product.id);
    await expect(
      products.activateProduct(testDb, merchant.id, product.id),
    ).rejects.toThrow(InvalidStateError);
    await expect(
      products.updateProduct(testDb, merchant.id, product.id, { active: true }),
    ).rejects.toThrow(InvalidStateError);
  });

  it("unarchives a product (without reactivating it)", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await products.archiveProduct(testDb, merchant.id, product.id);
    const restored = await products.unarchiveProduct(
      testDb,
      merchant.id,
      product.id,
    );
    expect(restored.archived).toBe(false);
    expect(restored.active).toBe(false);
  });
});

describe("default-price switching", () => {
  it("switches the default price to a different price of the same product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price1 = await newPrice(merchant.id, product.id, 12_000_000n);
    const price2 = await newPrice(merchant.id, product.id, 24_000_000n);
    await products.setDefaultPrice(testDb, merchant.id, product.id, price1.id);
    expect(
      (await products.getProduct(testDb, merchant.id, product.id)).defaultPriceId,
    ).toBe(price1.id);

    const updated = await products.setDefaultPrice(
      testDb,
      merchant.id,
      product.id,
      price2.id,
    );
    expect(updated.defaultPriceId).toBe(price2.id);
  });

  it("rejects a default price that belongs to a different product", async () => {
    const merchant = await newMerchant();
    const productA = await newProduct(merchant.id, "Pro plan");
    const productB = await newProduct(merchant.id, "Starter plan");
    const priceB = await newPrice(merchant.id, productB.id, 5_000_000n);
    await expect(
      products.setDefaultPrice(testDb, merchant.id, productA.id, priceB.id),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("immutable used-price behavior", () => {
  it("locks a price once an opened checkout session references it", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);

    const [priceRow] = await testDb
      .select()
      .from(priceTable)
      .where(eq(priceTable.id, price.id));
    expect(priceRow?.locked).toBe(true);

    // Editing (even toggling active) is rejected once used.
    await expect(
      prices.updatePrice(testDb, merchant.id, price.id, { active: false }),
    ).rejects.toThrow(ConflictError);
  });

  it("allows creating a replacement price and switching the default to it", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const oldPrice = await newPrice(merchant.id, product.id, 12_000_000n);
    await products.setDefaultPrice(testDb, merchant.id, product.id, oldPrice.id);

    const replacement = await prices.createPrice(testDb, merchant.id, {
      productId: product.id,
      currency: "USD",
      tokenSymbol: "USDC",
      tokenDecimals: USDC,
      unitAmount: 15_000_000n,
    });
    const updated = await products.setDefaultPrice(
      testDb,
      merchant.id,
      product.id,
      replacement.id,
    );
    expect(updated.defaultPriceId).toBe(replacement.id);
  });
});

describe("duplicate active-price rejection", () => {
  it("rejects an identical active price (same product, currency, token, amount)", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await newPrice(merchant.id, product.id, 12_000_000n, "USDC");
    await expect(newPrice(merchant.id, product.id, 12_000_000n, "USDC")).rejects.toThrow(
      ConflictError,
    );
  });

  it("allows the same amount with a different token symbol", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await newPrice(merchant.id, product.id, 12_000_000n, "USDC");
    await expect(
      newPrice(merchant.id, product.id, 12_000_000n, "USDT"),
    ).resolves.toBeTruthy();
  });

  it("allows an inactive duplicate (excluded from the unique index)", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await newPrice(merchant.id, product.id, 12_000_000n, "USDC");
    await expect(
      prices.createPrice(testDb, merchant.id, {
        productId: product.id,
        currency: "USD",
        tokenSymbol: "USDC",
        tokenDecimals: USDC,
        unitAmount: 12_000_000n,
        active: false,
      }),
    ).resolves.toBeTruthy();
  });
});

describe("merchant ownership enforcement", () => {
  it("rejects reading a product owned by another merchant", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const product = await newProduct(a.id);
    await expect(products.getProduct(testDb, b.id, product.id)).rejects.toThrow(
      NotFoundError,
    );
  });

  it("rejects listing prices for a product owned by another merchant", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const product = await newProduct(a.id);
    await newPrice(a.id, product.id);
    await expect(
      prices.listPricesForProduct(testDb, b.id, product.id),
    ).rejects.toThrow(NotFoundError);
  });
});