import { and, eq, inArray } from "drizzle-orm";
import {
  checkoutSession,
  checkoutLineItem,
  price,
  customer,
} from "../db/schema";
import type { CheckoutSessionState } from "../db/schema/enums";
import type { Database } from "../db/client";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
} from "../domain/errors";
import {
  calculateLineTotal,
  calculateSessionAmounts,
  quantitySchema,
} from "../domain/amounts";
import {
  assertCheckoutTransition,
  isCheckoutMutable,
} from "../domain/state-transitions";
import { generatePublicToken, hashToken } from "../domain/tokens";
import { recordAudit } from "./audit";
import { getProduct } from "./products";
import { getPrice } from "./prices";
import { getMerchant } from "./merchants";

export type CheckoutSessionRow = typeof checkoutSession.$inferSelect;
export type CheckoutLineItemRow = typeof checkoutLineItem.$inferSelect;

export interface CreateCheckoutSessionInput {
  productId: string;
  priceId: string;
  quantity?: number;
  customerEmail?: string;
  customerName?: string;
  customerId?: string;
  successUrl?: string;
  cancelUrl?: string;
  expiresAt?: Date;
  paymentMemo?: string;
  discount?: bigint;
  tax?: bigint;
  payoutWalletSnapshot?: string;
}

function merchantSnapshot(row: { id: string; name: string }) {
  return { id: row.id, name: row.name };
}

function productSnapshot(row: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
}) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: row.imageUrl,
  };
}

function priceSnapshot(row: {
  id: string;
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  unitAmount: bigint;
}) {
  // Store amounts as strings inside JSON to keep them bigint-safe.
  return {
    id: row.id,
    currency: row.currency,
    tokenSymbol: row.tokenSymbol,
    tokenDecimals: row.tokenDecimals,
    unitAmount: row.unitAmount.toString(),
  };
}

export async function getCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
): Promise<CheckoutSessionRow> {
  const [row] = await db
    .select()
    .from(checkoutSession)
    .where(
      and(
        eq(checkoutSession.id, sessionId),
        eq(checkoutSession.merchantId, merchantId),
      ),
    );
  if (!row) throw new NotFoundError("Checkout session not found");
  return row;
}

/** Public lookup by raw token (for future hosted checkout). No merchant scope. */
export async function getByPublicToken(
  db: Database,
  rawToken: string,
): Promise<CheckoutSessionRow | null> {
  const tokenHash = hashToken(rawToken);
  const [row] = await db
    .select()
    .from(checkoutSession)
    .where(eq(checkoutSession.publicTokenHash, tokenHash));
  return row ?? null;
}

export async function createCheckoutSession(
  db: Database,
  merchantId: string,
  input: CreateCheckoutSessionInput,
  actorEmail?: string,
): Promise<{ session: CheckoutSessionRow; publicToken: string }> {
  const productRow = await getProduct(db, merchantId, input.productId);
  if (productRow.archived || !productRow.active) {
    throw new ConflictError("Product must be active and not archived");
  }

  const priceRow = await getPrice(db, merchantId, input.priceId);
  if (priceRow.productId !== input.productId) {
    throw new ConflictError("Price does not belong to this product");
  }
  if (!priceRow.active) {
    throw new ConflictError("Price must be active");
  }

  const quantity = input.quantity ?? 1;
  const qtyParsed = quantitySchema.safeParse(quantity);
  if (!qtyParsed.success) {
    throw new ConflictError("quantity must be a positive integer");
  }

  const lineTotal = calculateLineTotal(priceRow.unitAmount, quantity);
  const subtotal = lineTotal;
  const amounts = calculateSessionAmounts({
    subtotal,
    discount: input.discount,
    tax: input.tax,
  });

  const merchantRow = await getMerchant(db, merchantId);

  if (input.customerId) {
    const [cust] = await db
      .select({ id: customer.id })
      .from(customer)
      .where(
        and(
          eq(customer.id, input.customerId),
          eq(customer.merchantId, merchantId),
        ),
      );
    if (!cust) throw new NotFoundError("Customer not found");
  }

  const publicToken = generatePublicToken();
  const tokenHash = hashToken(publicToken);

  const [session] = await db
    .insert(checkoutSession)
    .values({
      merchantId,
      publicTokenHash: tokenHash,
      state: "draft",
      merchantSnapshot: merchantSnapshot(merchantRow),
      productSnapshot: productSnapshot(productRow),
      priceSnapshot: priceSnapshot(priceRow),
      customerEmail: input.customerEmail ?? null,
      customerName: input.customerName ?? null,
      customerId: input.customerId ?? null,
      subtotal,
      discount: amounts.discount,
      tax: amounts.tax,
      total: amounts.total,
      amountPaid: 0n,
      amountDue: amounts.amountDue,
      successUrl: input.successUrl ?? null,
      cancelUrl: input.cancelUrl ?? null,
      expiresAt: input.expiresAt ?? null,
      paymentMemo: input.paymentMemo ?? null,
      arcNetwork: "testnet",
      payoutWalletSnapshot: input.payoutWalletSnapshot ?? null,
    })
    .returning();
  if (!session) throw new Error("Failed to create checkout session");

  await db.insert(checkoutLineItem).values({
    checkoutSessionId: session.id,
    productId: productRow.id,
    priceId: priceRow.id,
    productSnapshot: productSnapshot(productRow),
    priceSnapshot: priceSnapshot(priceRow),
    unitAmount: priceRow.unitAmount,
    quantity,
    lineTotal,
  });

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "create",
    entityType: "checkout_session",
    entityId: session.id,
    payload: { productId: productRow.id, priceId: priceRow.id, quantity },
  });

  return { session, publicToken };
}

/** Move a draft session to "open": finalize snapshots/amounts and lock prices. */
export async function openCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
): Promise<CheckoutSessionRow> {
  const session = await getCheckoutSession(db, merchantId, sessionId);
  assertCheckoutTransition(session.state, "open");

  const lineItems = await db
    .select()
    .from(checkoutLineItem)
    .where(eq(checkoutLineItem.checkoutSessionId, session.id));

  if (lineItems.length === 0) {
    throw new InvalidStateError("Cannot open a session with no line items");
  }

  let subtotal = 0n;
  const priceIds = new Set<string>();
  for (const item of lineItems) {
    const priceRow = await getPrice(db, merchantId, item.priceId);
    const lineTotal = calculateLineTotal(priceRow.unitAmount, item.quantity);
    subtotal += lineTotal;
    priceIds.add(item.priceId);

    await db
      .update(checkoutLineItem)
      .set({
        unitAmount: priceRow.unitAmount,
        lineTotal,
        productSnapshot: productSnapshot(
          await getProduct(db, merchantId, item.productId),
        ),
        priceSnapshot: priceSnapshot(priceRow),
      })
      .where(eq(checkoutLineItem.id, item.id));
  }

  const amounts = calculateSessionAmounts({
    subtotal,
    discount: session.discount,
    tax: session.tax,
    amountPaid: session.amountPaid,
  });

  const merchantRow = await getMerchant(db, merchantId);
  const firstItem = lineItems[0];
  if (!firstItem)
    throw new InvalidStateError("Cannot open a session with no line items");
  const productRow = await getProduct(db, merchantId, firstItem.productId);
  const priceRow = await getPrice(db, merchantId, firstItem.priceId);

  const [updated] = await db
    .update(checkoutSession)
    .set({
      state: "open",
      openedAt: new Date(),
      merchantSnapshot: merchantSnapshot(merchantRow),
      productSnapshot: productSnapshot(productRow),
      priceSnapshot: priceSnapshot(priceRow),
      subtotal,
      total: amounts.total,
      amountDue: amounts.amountDue,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(checkoutSession.id, sessionId),
        eq(checkoutSession.merchantId, merchantId),
      ),
    )
    .returning();
  if (!updated) throw new NotFoundError("Checkout session not found");

  // Lock referenced prices so they become immutable.
  if (priceIds.size > 0) {
    await db
      .update(price)
      .set({ locked: true })
      .where(
        and(inArray(price.id, [...priceIds]), eq(price.merchantId, merchantId)),
      );
  }

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "open",
    entityType: "checkout_session",
    entityId: sessionId,
    payload: { total: amounts.total.toString() },
  });

  return updated;
}

async function transitionSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  to: CheckoutSessionState,
  action: string,
  actorEmail?: string,
): Promise<CheckoutSessionRow> {
  const session = await getCheckoutSession(db, merchantId, sessionId);
  assertCheckoutTransition(session.state, to);

  const [updated] = await db
    .update(checkoutSession)
    .set({ state: to, updatedAt: new Date() })
    .where(
      and(
        eq(checkoutSession.id, sessionId),
        eq(checkoutSession.merchantId, merchantId),
      ),
    )
    .returning();
  if (!updated) throw new NotFoundError("Checkout session not found");

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action,
    entityType: "checkout_session",
    entityId: sessionId,
    payload: { from: session.state, to },
  });

  return updated;
}

export function cancelCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
) {
  return transitionSession(
    db,
    merchantId,
    sessionId,
    "cancelled",
    "cancel",
    actorEmail,
  );
}

export function expireCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
) {
  return transitionSession(
    db,
    merchantId,
    sessionId,
    "expired",
    "expire",
    actorEmail,
  );
}

export function completeCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
) {
  return transitionSession(
    db,
    merchantId,
    sessionId,
    "completed",
    "complete",
    actorEmail,
  );
}

export function failCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
) {
  return transitionSession(
    db,
    merchantId,
    sessionId,
    "failed",
    "fail",
    actorEmail,
  );
}

export interface UpdateCheckoutSessionInput {
  customerEmail?: string;
  customerName?: string;
  successUrl?: string;
  cancelUrl?: string;
  expiresAt?: Date | null;
  paymentMemo?: string;
  discount?: bigint;
  tax?: bigint;
}

/** Update a session. Only allowed while it is still a draft. */
export async function updateCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  patch: UpdateCheckoutSessionInput,
  actorEmail?: string,
): Promise<CheckoutSessionRow> {
  const session = await getCheckoutSession(db, merchantId, sessionId);
  if (!isCheckoutMutable(session.state)) {
    throw new InvalidStateError(
      "Checkout session is immutable after being opened",
    );
  }

  let setValues: Record<string, unknown> = {
    customerEmail: patch.customerEmail,
    customerName: patch.customerName,
    successUrl: patch.successUrl,
    cancelUrl: patch.cancelUrl,
    expiresAt: patch.expiresAt,
    paymentMemo: patch.paymentMemo,
    updatedAt: new Date(),
  };

  if (patch.discount !== undefined || patch.tax !== undefined) {
    const amounts = calculateSessionAmounts({
      subtotal: session.subtotal,
      discount: patch.discount ?? session.discount,
      tax: patch.tax ?? session.tax,
      amountPaid: session.amountPaid,
    });
    setValues = {
      ...setValues,
      discount: amounts.discount,
      tax: amounts.tax,
      total: amounts.total,
      amountDue: amounts.amountDue,
    };
  }

  const [updated] = await db
    .update(checkoutSession)
    .set(setValues)
    .where(
      and(
        eq(checkoutSession.id, sessionId),
        eq(checkoutSession.merchantId, merchantId),
      ),
    )
    .returning();
  if (!updated) throw new NotFoundError("Checkout session not found");

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "update",
    entityType: "checkout_session",
    entityId: sessionId,
    payload: { patch: Object.keys(patch) },
  });

  return updated;
}
