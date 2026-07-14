import { describe, it, expect, beforeEach } from "vitest";
import { sql, eq } from "drizzle-orm";
import {
  auditEvent,
  checkoutLineItem,
  price as priceTable,
  product as productTable,
} from "../../db/schema";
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
import { fromBaseUnits } from "../../domain/amounts";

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

/** Open a freshly created single-line checkout. */
async function openSession(merchantId: string, productId: string, priceId: string) {
  const { session } = await checkoutSessions.createCheckoutSession(
    testDb,
    merchantId,
    { productId, priceId },
  );
  return checkoutSessions.openCheckoutSession(testDb, merchantId, session.id);
}

describe("checkout builder (multi-line create)", () => {
  it("creates a multi-line draft and persists a line item per input", async () => {
    const merchant = await newMerchant();
    const a = await newProduct(merchant.id, "Pro plan");
    const priceA = await newPrice(merchant.id, a.id, 10_000_000n);
    const b = await newProduct(merchant.id, "Credit pack");
    const priceB = await newPrice(merchant.id, b.id, 2_000_000n);

    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      {
        lines: [
          { productId: a.id, priceId: priceA.id, quantity: 2 },
          { productId: b.id, priceId: priceB.id, quantity: 5 },
        ],
        customerEmail: "alice@example.com",
        customerName: "Alice",
        discount: 4_000_000n,
        tax: 600_000n,
      },
    );

    expect(session.state).toBe("draft");
    expect(publicToken).toMatch(/^cs_/);
    // subtotal = 2*10m + 5*2m = 30m; total = 30m - 4m + 600k = 26_600_000
    expect(session.subtotal).toBe(30_000_000n);
    expect(session.discount).toBe(4_000_000n);
    expect(session.tax).toBe(600_000n);
    expect(session.total).toBe(26_600_000n);
    expect(session.amountDue).toBe(26_600_000n);

    const items = await testDb
      .select()
      .from(checkoutLineItem)
      .where(eq(checkoutLineItem.checkoutSessionId, session.id));
    expect(items).toHaveLength(2);
    expect(items[0]?.quantity).toBe(2);
    expect(items[1]?.quantity).toBe(5);
  });

  it("rejects an empty line set", async () => {
    const merchant = await newMerchant();
    await expect(
      checkoutSessions.createCheckoutSession(testDb, merchant.id, { lines: [] }),
    ).rejects.toThrow(ConflictError);
  });

  it("rejects an archived product", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    await products.archiveProduct(testDb, merchant.id, product.id);

    await expect(
      checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        lines: [{ productId: product.id, priceId: price.id }],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it("rejects an inactive price", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    await prices.updatePrice(testDb, merchant.id, price.id, { active: false });

    await expect(
      checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        lines: [{ productId: product.id, priceId: price.id }],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it("rejects a price that does not belong to the product", async () => {
    const merchant = await newMerchant();
    const a = await newProduct(merchant.id, "A");
    const b = await newProduct(merchant.id, "B");
    const priceB = await newPrice(merchant.id, b.id);

    await expect(
      checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        lines: [{ productId: a.id, priceId: priceB.id }],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it("rejects a non-positive quantity", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);

    await expect(
      checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        lines: [{ productId: product.id, priceId: price.id, quantity: 0 }],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it("enforces merchant ownership when resolving lines", async () => {
    const a = await newMerchant("A");
    const b = await merchants.createMerchant(testDb, { name: "B" });
    const product = await newProduct(a.id);
    const price = await newPrice(a.id, product.id);

    await expect(
      checkoutSessions.createCheckoutSession(testDb, b.id, {
        lines: [{ productId: product.id, priceId: price.id }],
      }),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("snapshots and immutability after open", () => {
  it("locks referenced prices so they cannot be edited", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);
    expect(opened.state).toBe("open");

    const [row] = await testDb
      .select()
      .from(priceTable)
      .where(eq(priceTable.id, price.id));
    expect(row?.locked).toBe(true);

    await expect(
      prices.updatePrice(testDb, merchant.id, price.id, { active: false }),
    ).rejects.toThrow(ConflictError);
  });

  it("keeps the opened checkout's product snapshot after the product is renamed", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id, "Original name");
    const price = await newPrice(merchant.id, product.id);
    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);

    // Rename the live product after the checkout was opened.
    await products.updateProduct(testDb, merchant.id, product.id, {
      name: "Renamed product",
    });

    // The public checkout still shows the snapshot name, not the live one.
    const pub = await checkoutSessions.loadPublicCheckout(testDb, publicToken);
    expect(pub).not.toBeNull();
    expect(pub!.lines[0]?.productName).toBe("Original name");

    // The live product row really did change.
    const [live] = await testDb
      .select()
      .from(productTable)
      .where(eq(productTable.id, product.id));
    expect(live?.name).toBe("Renamed product");
  });

  it("forbids editing an opened checkout session", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);

    await expect(
      checkoutSessions.updateCheckoutSession(testDb, merchant.id, opened.id, {
        customerEmail: "x@example.com",
      }),
    ).rejects.toThrow(InvalidStateError);
  });
});

describe("expiration and state transitions", () => {
  it("transitions open -> expired and records the audit event", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);

    const expired = await checkoutSessions.expireCheckoutSession(
      testDb,
      merchant.id,
      opened.id,
    );
    expect(expired.state).toBe("expired");

    const events = await testDb
      .select()
      .from(auditEvent)
      .where(
        sql`${auditEvent.entityType} = 'checkout_session' AND ${auditEvent.action} = 'expire'`,
      );
    expect(events).toHaveLength(1);
  });

  it("forbids expiring a draft (must be opened first)", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );

    await expect(
      checkoutSessions.expireCheckoutSession(testDb, merchant.id, session.id),
    ).rejects.toThrow(InvalidStateError);
  });

  it("cannot leave a terminal state", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);
    const cancelled = await checkoutSessions.cancelCheckoutSession(
      testDb,
      merchant.id,
      opened.id,
    );

    await expect(
      checkoutSessions.expireCheckoutSession(testDb, merchant.id, cancelled.id),
    ).rejects.toThrow(InvalidStateError);
  });
});

describe("re-open as draft", () => {
  it("re-opens an unpaid open checkout back to a draft", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);

    const draft = await checkoutSessions.reopenCheckoutSessionAsDraft(
      testDb,
      merchant.id,
      opened.id,
    );
    expect(draft.state).toBe("draft");

    // It is mutable again.
    const updated = await checkoutSessions.updateCheckoutSession(
      testDb,
      merchant.id,
      draft.id,
      { customerEmail: "x@example.com" },
    );
    expect(updated.customerEmail).toBe("x@example.com");
  });

  it("refuses to re-open a checkout that has already received a payment", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const opened = await openSession(merchant.id, product.id, price.id);

    // Simulate a settled payment by writing amountPaid directly. The
    // repository intentionally exposes no setter for amountPaid (payment
    // execution is a later milestone), so we touch the row via raw SQL.
    await testDb.execute(
      sql`UPDATE "checkout_session" SET "amount_paid" = 1000000 WHERE "id" = ${opened.id}`,
    );

    await expect(
      checkoutSessions.reopenCheckoutSessionAsDraft(
        testDb,
        merchant.id,
        opened.id,
      ),
    ).rejects.toThrow(InvalidStateError);
  });

  it("refuses to re-open a non-open checkout", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );

    await expect(
      checkoutSessions.reopenCheckoutSessionAsDraft(
        testDb,
        merchant.id,
        session.id,
      ),
    ).rejects.toThrow(InvalidStateError);
  });
});

describe("duplicate", () => {
  it("copies lines, customer, and totals into a fresh draft with a new token", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      {
        productId: product.id,
        priceId: price.id,
        customerEmail: "alice@example.com",
        discount: 1_000_000n,
      },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);

    const dup = await checkoutSessions.duplicateCheckoutSession(
      testDb,
      merchant.id,
      session.id,
    );
    expect(dup.session.state).toBe("draft");
    expect(dup.publicToken).not.toBe(publicToken);
    expect(dup.session.customerEmail).toBe("alice@example.com");
    expect(dup.session.discount).toBe(1_000_000n);

    const items = await testDb
      .select()
      .from(checkoutLineItem)
      .where(eq(checkoutLineItem.checkoutSessionId, dup.session.id));
    expect(items).toHaveLength(1);
  });

  it("records a duplicate audit event", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );
    await checkoutSessions.duplicateCheckoutSession(testDb, merchant.id, session.id);

    const events = await testDb
      .select()
      .from(auditEvent)
      .where(
        sql`${auditEvent.entityType} = 'checkout_session' AND ${auditEvent.action} = 'duplicate'`,
      );
    expect(events).toHaveLength(1);
  });

  it("enforces merchant ownership on the source", async () => {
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
      checkoutSessions.duplicateCheckoutSession(testDb, b.id, session.id),
    ).rejects.toThrow(NotFoundError);
  });
});

describe("audit events (preview, copy_link, reopen)", () => {
  it("records preview and copy_link audit events without changing state", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );

    await checkoutSessions.recordCheckoutPreview(testDb, merchant.id, session.id);
    await checkoutSessions.recordCopyLink(testDb, merchant.id, session.id);

    const refreshed = await checkoutSessions.getCheckoutSession(
      testDb,
      merchant.id,
      session.id,
    );
    expect(refreshed.state).toBe("draft");

    const actions = (
      await testDb
        .select({ action: auditEvent.action })
        .from(auditEvent)
        .where(sql`${auditEvent.entityType} = 'checkout_session'`)
    )
      .map((e) => e.action)
      .sort();
    expect(actions).toEqual(["copy_link", "create", "preview"]);
  });
});

describe("public hosted checkout loading", () => {
  it("returns null for an unknown token", async () => {
    const pub = await checkoutSessions.loadPublicCheckout(testDb, "cs_unknown");
    expect(pub).toBeNull();
  });

  it("exposes only snapshot display data and never database IDs", async () => {
    const merchant = await newMerchant();
    await merchants.upsertBusinessProfile(testDb, merchant.id, {
      businessName: "Acme Store",
      supportEmail: "support@example.com",
      brandColor: "#6d5ef6",
      logoUrl: "https://example.com/logo.png",
    });
    const product = await newProduct(merchant.id, "Pro plan");
    const price = await newPrice(merchant.id, product.id, 12_000_000n);
    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      {
        productId: product.id,
        priceId: price.id,
        customerEmail: "alice@example.com",
        paymentMemo: "Order #123",
      },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);

    const pub = await checkoutSessions.loadPublicCheckout(testDb, publicToken);
    expect(pub).not.toBeNull();
    expect(pub!.state).toBe("open");
    expect(pub!.merchantName).toBe("Acme Store");
    expect(pub!.merchantLogoUrl).toBe("https://example.com/logo.png");
    expect(pub!.brandColor).toBe("#6d5ef6");
    expect(pub!.supportEmail).toBe("support@example.com");
    expect(pub!.paymentMemo).toBe("Order #123");
    expect(pub!.tokenSymbol).toBe("USDC");
    expect(pub!.lines).toHaveLength(1);
    expect(pub!.lines[0]?.productName).toBe("Pro plan");
    expect(pub!.totalDisplay).toBe(fromBaseUnits(12_000_000n, USDC));

    // No database IDs leak into the public payload.
    const forbidden = ["id", "sessionId", "merchantId", "productId", "priceId"];
    for (const key of forbidden) {
      expect(pub).not.toHaveProperty(key);
      for (const line of pub!.lines) {
        expect(line).not.toHaveProperty(key);
      }
    }
  });

  it("returns a non-open state so the public page can render it", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);
    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      testDb,
      merchant.id,
      { productId: product.id, priceId: price.id },
    );
    await checkoutSessions.openCheckoutSession(testDb, merchant.id, session.id);
    await checkoutSessions.expireCheckoutSession(testDb, merchant.id, session.id);

    const pub = await checkoutSessions.loadPublicCheckout(testDb, publicToken);
    expect(pub?.state).toBe("expired");
  });
});

describe("dashboard listing", () => {
  it("paginates, filters by state, and searches by customer email", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const price = await newPrice(merchant.id, product.id);

    // Two drafts for alice, one open for bob.
    for (const email of ["alice@example.com", "alice@example.com"]) {
      await checkoutSessions.createCheckoutSession(testDb, merchant.id, {
        productId: product.id,
        priceId: price.id,
        customerEmail: email,
      });
    }
    const open = await openSession(merchant.id, product.id, price.id);
    await testDb.execute(
      sql`UPDATE "checkout_session" SET "customer_email" = 'bob@example.com' WHERE "id" = ${open.id}`,
    );

    const drafts = await checkoutSessions.listCheckoutSessionsPage(
      testDb,
      merchant.id,
      { status: "draft" },
    );
    expect(drafts.total).toBe(2);

    const alice = await checkoutSessions.listCheckoutSessionsPage(
      testDb,
      merchant.id,
      { search: "alice" },
    );
    expect(alice.total).toBe(2);
    expect(alice.items.every((i) => i.customerEmail === "alice@example.com")).toBe(true);

    const all = await checkoutSessions.listCheckoutSessionsPage(
      testDb,
      merchant.id,
      { page: 1, pageSize: 2 },
    );
    expect(all.total).toBe(3);
    expect(all.items).toHaveLength(2);
    expect(all.page).toBe(1);
    expect(all.pageSize).toBe(2);
  });

  it("sorts by total descending and ascending", async () => {
    const merchant = await newMerchant();
    const product = await newProduct(merchant.id);
    const cheap = await newPrice(merchant.id, product.id, 5_000_000n);
    const pricey = await newPrice(merchant.id, product.id, 50_000_000n);

    await checkoutSessions.createCheckoutSession(testDb, merchant.id, {
      productId: product.id,
      priceId: cheap.id,
    });
    await checkoutSessions.createCheckoutSession(testDb, merchant.id, {
      productId: product.id,
      priceId: pricey.id,
    });

    const high = await checkoutSessions.listCheckoutSessionsPage(
      testDb,
      merchant.id,
      { sort: "total-high" },
    );
    expect(high.items[0]?.total).toBe(50_000_000n);
    expect(high.items[1]?.total).toBe(5_000_000n);

    const low = await checkoutSessions.listCheckoutSessionsPage(
      testDb,
      merchant.id,
      { sort: "total-low" },
    );
    expect(low.items[0]?.total).toBe(5_000_000n);
  });
});