import { describe, it, expect, beforeEach } from "vitest";
import { sql } from "drizzle-orm";
import { auditEvent, price as priceTable } from "../../db/schema";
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
) {
  return prices.createPrice(testDb, merchantId, {
    productId,
    currency: "USD",
    tokenSymbol: "USDC",
    tokenDecimals: USDC,
    unitAmount,
  });
}

describe("merchants repository", () => {
  it("creates a merchant, adds members, and reads them back", async () => {
    const merchant = await newMerchant();
    await merchants.addMember(testDb, merchant.id, {
      email: "owner@example.com",
      role: "owner",
    });
    await merchants.addMember(testDb, merchant.id, {
      email: "admin@example.com",
      role: "admin",
    });

    const members = await merchants.listMembers(testDb, merchant.id);
    expect(members).toHaveLength(2);

    const fetched = await merchants.getMerchant(testDb, merchant.id);
    expect(fetched.name).toBe("Acme Store");
  });

  it("upserts a business profile", async () => {
    const merchant = await newMerchant();
    await merchants.upsertBusinessProfile(testDb, merchant.id, {
      businessName: "Acme",
      website: "https://example.com",
    });
    const updated = await merchants.upsertBusinessProfile(testDb, merchant.id, {
      businessName: "Acme Store",
      website: "https://example.com",
    });
    expect(updated.businessName).toBe("Acme Store");

    const profile = await merchants.getBusinessProfile(testDb, merchant.id);
    expect(profile?.businessName).toBe("Acme Store");
  });

  it("rejects a duplicate member email", async () => {
    const merchant = await newMerchant();
    await merchants.addMember(testDb, merchant.id, {
      email: "owner@example.com",
      role: "owner",
    });
    await expect(
      merchants.addMember(testDb, merchant.id, {
        email: "owner@example.com",
        role: "admin",
      }),
    ).rejects.toThrow(ConflictError);
  });
});

describe("products repository", () => {
  it("creates a product with a derived slug and reads it back", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id, "Pro plan");
    expect(product.slug).toBe("pro-plan");
    expect(product.active).toBe(true);
    expect(product.archived).toBe(false);

    const fetched = await products.getProduct(testDb, merchant.id, product.id);
    expect(fetched.id).toBe(product.id);
  });

  it("rejects a duplicate slug per merchant", async () => {
    const merchant = await newMerchant();
    await newProduct(merchant.id, "Pro plan");
    await expect(newProduct(merchant.id, "Pro plan")).rejects.toThrow(
      ConflictError,
    );
  });

  it("archives and unarchives a product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const archived = await products.archiveProduct(
      testDb,
      merchant.id,
      product.id,
    );
    expect(archived.archived).toBe(true);
    expect(archived.active).toBe(false);
    await expect(
      products.archiveProduct(testDb, merchant.id, product.id),
    ).rejects.toThrow(InvalidStateError);

    const restored = await products.unarchiveProduct(
      testDb,
      merchant.id,
      product.id,
    );
    expect(restored.archived).toBe(false);
  });

  it("enforces merchant ownership on reads", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const product = await newProduct(a.id);
    await expect(products.getProduct(testDb, b.id, product.id)).rejects.toThrow(
      NotFoundError,
    );
  });
});

describe("prices repository", () => {
  it("creates a price and lists prices for a product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const list = await prices.listPricesForProduct(
      testDb,
      merchant.id,
      product.id,
    );
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe(price.id);
  });

  it("rejects duplicate active prices with identical product, currency, amount", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await newPrice(merchant.id, product.id, 12_000_000n);
    await expect(
      newPrice(merchant.id, product.id, 12_000_000n),
    ).rejects.toThrow(ConflictError);
  });

  it("allows a different amount for the same product and currency", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await newPrice(merchant.id, product.id, 12_000_000n);
    await expect(
      newPrice(merchant.id, product.id, 24_000_000n),
    ).resolves.toBeTruthy();
  });

  it("toggles active before the price is used", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const deactivated = await prices.updatePrice(
      testDb,
      merchant.id,
      price.id,
      { active: false },
    );
    expect(deactivated.active).toBe(false);
  });
});

describe("checkout sessions repository", () => {
  it("creates a draft session with a public token and finds it by token", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session, publicToken } =
      await checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        productId: product.id,
        priceId: price.id,
      });
    expect(session.state).toBe("draft");
    expect(publicToken).toMatch(/^cs_/);

    const found = await checkoutSessions.getByPublicToken(testDb, publicToken);
    expect(found?.id).toBe(session.id);
  });

  it("opens a session, locks referenced prices, and becomes immutable", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );

    const opened = await checkoutSessions.openCheckoutSession(
      testDb,
      merchant.id,
      session.id,
    );
    expect(opened.state).toBe("open");
    expect(opened.openedAt).not.toBeNull();

    const [priceRow] = await testDb
      .select()
      .from(priceTable)
      .where(sql`${priceTable.id} = ${price.id}`);
    expect(priceRow?.locked).toBe(true);

    // The price is now immutable.
    await expect(
      prices.updatePrice(testDb, merchant.id, price.id, { active: false }),
    ).rejects.toThrow(ConflictError);

    // The session is now immutable.
    await expect(
      checkoutSessions.updateCheckoutSession(testDb, merchant.id, session.id, {
        customerEmail: "x@example.com",
      }),
    ).rejects.toThrow(InvalidStateError);
  });

  it("allows updating a draft session and recomputes totals", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id, 12_000_000n);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );

    const updated = await checkoutSessions.updateCheckoutSession(
      testDb,
      merchant.id,
      session.id,
      { discount: 2_000_000n, tax: 600_000n },
    );
    expect(updated.total).toBe(10_600_000n);
    expect(updated.amountDue).toBe(10_600_000n);
  });

  it("transitions an open session through complete, cancel, expire, and fail", async () => {
    const merchant = await newMerchant();
    let n = 0;

    const makeSession = async () => {
      const product = await newProduct(merchant.id, `Pro plan ${++n}`);
      const price = await newPrice(merchant.id, product.id);
      const { session } = await checkoutSessions.createCheckoutSession(
        testDb,
        merchant.id,
        { productId: product.id, priceId: price.id },
      );
      return checkoutSessions.openCheckoutSession(
        testDb,
        merchant.id,
        session.id,
      );
    };

    const completed = await makeSession();
    expect(
      (
        await checkoutSessions.completeCheckoutSession(
          testDb,
          merchant.id,
          completed.id,
        )
      ).state,
    ).toBe("completed");

    const cancelable = await makeSession();
    expect(
      (
        await checkoutSessions.cancelCheckoutSession(
          testDb,
          merchant.id,
          cancelable.id,
        )
      ).state,
    ).toBe("cancelled");

    const expirable = await makeSession();
    expect(
      (
        await checkoutSessions.expireCheckoutSession(
          testDb,
          merchant.id,
          expirable.id,
        )
      ).state,
    ).toBe("expired");

    const failable = await makeSession();
    expect(
      (
        await checkoutSessions.failCheckoutSession(
          testDb,
          merchant.id,
          failable.id,
        )
      ).state,
    ).toBe("failed");
  });

  it("enforces merchant ownership on session reads", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const product = await newProduct(a.id);
    const price = await newPrice(a.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      a.id,
      { productId: product.id, priceId: price.id },
    );
    await expect(
      checkoutSessions.getCheckoutSession(testDb, b.id, session.id),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("audit logging", () => {
  it("records audit events for product create, update, and archive", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    await products.updateProduct(testDb, merchant.id, product.id, {
      name: "Pro plan v2",
    });
    await products.archiveProduct(testDb, merchant.id, product.id);

    const events = await testDb
      .select()
      .from(auditEvent)
      .where(sql`${auditEvent.entityType} = 'product'`);
    const actions = events.map((e) => e.action).sort();
    expect(actions).toEqual(["archive", "create", "update"]);
  });

  it("records an audit event when a checkout session is opened", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);

    const events = await testDb
      .select()
      .from(auditEvent)
      .where(
        sql`${auditEvent.entityType} = 'checkout_session' AND ${auditEvent.action} = 'open'`,
      );
    expect(events).toHaveLength(1);
  });
});
