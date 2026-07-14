import { and, count, desc, asc, eq, inArray, sql } from "drizzle-orm";
import {
  checkoutSession,
  checkoutLineItem,
  price,
  customer,
  businessProfile,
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
  fromBaseUnits,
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

/** A single line in a checkout: a product, a price, and a quantity. */
export interface CheckoutLineInput {
  productId: string;
  priceId: string;
  quantity?: number;
}

export interface CreateCheckoutSessionInput {
  /** Single-line convenience (backward compatible). Ignored when `lines` is set. */
  productId?: string;
  priceId?: string;
  quantity?: number;
  /** Multi-line builder input. When set, overrides productId/priceId. */
  lines?: CheckoutLineInput[];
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

interface ResolvedLine {
  productId: string;
  priceId: string;
  quantity: number;
  unitAmount: bigint;
  lineTotal: bigint;
  productSnapshot: ReturnType<typeof productSnapshot>;
  priceSnapshot: ReturnType<typeof priceSnapshot>;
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

/** Parse a stored price snapshot back into a bigint-safe shape. */
function readPriceSnapshot(s: unknown): {
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  unitAmount: bigint;
} {
  const row = (s ?? {}) as Record<string, unknown>;
  return {
    currency: String(row.currency ?? ""),
    tokenSymbol: String(row.tokenSymbol ?? ""),
    tokenDecimals: Number(row.tokenDecimals ?? 0),
    unitAmount: BigInt((row.unitAmount as string | number | bigint) ?? 0),
  };
}

function readProductSnapshot(s: unknown): {
  name: string;
  description: string | null;
  imageUrl: string | null;
} {
  const row = (s ?? {}) as Record<string, unknown>;
  return {
    name: String(row.name ?? ""),
    description: (row.description as string | null) ?? null,
    imageUrl: (row.imageUrl as string | null) ?? null,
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

/** Public lookup by raw token (for hosted checkout). No merchant scope. */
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

/** Resolve and validate every line of a checkout builder request. */
async function resolveLines(
  db: Database,
  merchantId: string,
  lines: CheckoutLineInput[],
): Promise<ResolvedLine[]> {
  if (lines.length === 0) {
    throw new ConflictError("Checkout must contain at least one line item");
  }
  const resolved: ResolvedLine[] = [];
  for (const line of lines) {
    const productRow = await getProduct(db, merchantId, line.productId);
    if (productRow.archived || !productRow.active) {
      throw new ConflictError(
        `Product "${productRow.name}" must be active and not archived`,
      );
    }

    const priceRow = await getPrice(db, merchantId, line.priceId);
    if (priceRow.productId !== line.productId) {
      throw new ConflictError("Price does not belong to this product");
    }
    if (!priceRow.active) {
      throw new ConflictError(`Price for "${productRow.name}" must be active`);
    }

    const quantity = line.quantity ?? 1;
    const qtyParsed = quantitySchema.safeParse(quantity);
    if (!qtyParsed.success) {
      throw new ConflictError("quantity must be a positive integer");
    }

    const lineTotal = calculateLineTotal(priceRow.unitAmount, quantity);
    resolved.push({
      productId: productRow.id,
      priceId: priceRow.id,
      quantity,
      unitAmount: priceRow.unitAmount,
      lineTotal,
      productSnapshot: productSnapshot(productRow),
      priceSnapshot: priceSnapshot(priceRow),
    });
  }
  return resolved;
}

export async function createCheckoutSession(
  db: Database,
  merchantId: string,
  input: CreateCheckoutSessionInput,
  actorEmail?: string,
): Promise<{ session: CheckoutSessionRow; publicToken: string }> {
  const lineInputs: CheckoutLineInput[] = input.lines
    ? input.lines
    : input.productId && input.priceId
      ? [{ productId: input.productId, priceId: input.priceId, quantity: input.quantity }]
      : [];
  const resolved = await resolveLines(db, merchantId, lineInputs);

  const subtotal = resolved.reduce((sum, l) => sum + l.lineTotal, 0n);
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
  const first = resolved[0]!;

  const [session] = await db
    .insert(checkoutSession)
    .values({
      merchantId,
      publicTokenHash: tokenHash,
      publicToken,
      state: "draft",
      merchantSnapshot: merchantSnapshot(merchantRow),
      productSnapshot: first.productSnapshot,
      priceSnapshot: first.priceSnapshot,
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

  for (const line of resolved) {
    await db.insert(checkoutLineItem).values({
      checkoutSessionId: session.id,
      productId: line.productId,
      priceId: line.priceId,
      productSnapshot: line.productSnapshot,
      priceSnapshot: line.priceSnapshot,
      unitAmount: line.unitAmount,
      quantity: line.quantity,
      lineTotal: line.lineTotal,
    });
  }

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "create",
    entityType: "checkout_session",
    entityId: session.id,
    payload: { lineCount: resolved.length, total: amounts.total.toString() },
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
  customerEmail?: string | null;
  customerName?: string | null;
  successUrl?: string | null;
  cancelUrl?: string | null;
  expiresAt?: Date | null;
  paymentMemo?: string | null;
  discount?: bigint;
  tax?: bigint;
  /** Replace all line items (draft only). Recomputes subtotal and totals. */
  lines?: CheckoutLineInput[];
}

/** Update a session. Only allowed while it is still a draft (before it is opened). */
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

  // Optionally replace the line items, which changes the subtotal.
  let subtotal = session.subtotal;
  let resolved: ResolvedLine[] | undefined;
  if (patch.lines) {
    resolved = await resolveLines(db, merchantId, patch.lines);
    subtotal = resolved.reduce((sum, l) => sum + l.lineTotal, 0n);
    setValues = {
      ...setValues,
      subtotal,
      productSnapshot: resolved[0]!.productSnapshot,
      priceSnapshot: resolved[0]!.priceSnapshot,
    };
  }

  if (patch.lines || patch.discount !== undefined || patch.tax !== undefined) {
    const amounts = calculateSessionAmounts({
      subtotal,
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

  if (resolved) {
    await db
      .delete(checkoutLineItem)
      .where(eq(checkoutLineItem.checkoutSessionId, sessionId));
    for (const line of resolved) {
      await db.insert(checkoutLineItem).values({
        checkoutSessionId: sessionId,
        productId: line.productId,
        priceId: line.priceId,
        productSnapshot: line.productSnapshot,
        priceSnapshot: line.priceSnapshot,
        unitAmount: line.unitAmount,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      });
    }
  }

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

// --- Catalogue of checkout sessions for the dashboard -----------------------

export type CheckoutStatusFilter =
  | "all"
  | "draft"
  | "open"
  | "expired"
  | "completed"
  | "cancelled"
  | "failed";

export type CheckoutSort =
  | "newest"
  | "oldest"
  | "total-high"
  | "total-low"
  | "expires";

export interface ListCheckoutSessionsOptions {
  search?: string;
  status?: CheckoutStatusFilter;
  sort?: CheckoutSort;
  page?: number;
  pageSize?: number;
}

export interface CheckoutListItem {
  id: string;
  state: CheckoutSessionState;
  total: bigint;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
  customerEmail: string | null;
  customerName: string | null;
  productName: string | null;
  publicToken: string | null;
  createdAt: Date;
  expiresAt: Date | null;
}

export interface CheckoutPage {
  items: CheckoutListItem[];
  total: number;
  page: number;
  pageSize: number;
}

function buildStatusCondition(status: CheckoutStatusFilter) {
  switch (status) {
    case "all":
      return undefined;
    default:
      return eq(checkoutSession.state, status);
  }
}

export async function listCheckoutSessionsPage(
  db: Database,
  merchantId: string,
  opts: ListCheckoutSessionsOptions = {},
): Promise<CheckoutPage> {
  const status = opts.status ?? "all";
  const sort = opts.sort ?? "newest";
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 10));

  const conditions = [eq(checkoutSession.merchantId, merchantId)];
  const statusCond = buildStatusCondition(status);
  if (statusCond) conditions.push(statusCond);
  if (opts.search) {
    const pattern = `%${opts.search}%`;
    conditions.push(
      sql`(${checkoutSession.customerEmail} ILIKE ${pattern} OR ${checkoutSession.productSnapshot}->>'name' ILIKE ${pattern})`,
    );
  }
  const where = and(...conditions);

  const orderBy = (() => {
    switch (sort) {
      case "oldest":
        return asc(checkoutSession.createdAt);
      case "total-high":
        return desc(checkoutSession.total);
      case "total-low":
        return asc(checkoutSession.total);
      case "expires":
        return asc(checkoutSession.expiresAt);
      case "newest":
      default:
        return desc(checkoutSession.createdAt);
    }
  })();

  const [totalRow] = await db
    .select({ value: count() })
    .from(checkoutSession)
    .where(where);

  const rows = await db
    .select()
    .from(checkoutSession)
    .where(where)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const items: CheckoutListItem[] = rows.map((row) => {
    const priceSnap = readPriceSnapshot(row.priceSnapshot);
    const productSnap = readProductSnapshot(row.productSnapshot);
    return {
      id: row.id,
      state: row.state,
      total: row.total,
      tokenSymbol: priceSnap.tokenSymbol,
      tokenDecimals: priceSnap.tokenDecimals,
      currency: priceSnap.currency,
      customerEmail: row.customerEmail,
      customerName: row.customerName,
      productName: productSnap.name || null,
      publicToken: row.publicToken,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    };
  });

  return { items, total: totalRow?.value ?? 0, page, pageSize };
}

// --- Detail / preview --------------------------------------------------------

export interface CheckoutDetailLine {
  id: string;
  productId: string;
  priceId: string;
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  unitAmount: bigint;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
  quantity: number;
  lineTotal: bigint;
}

export interface CheckoutDetail {
  session: CheckoutSessionRow;
  lines: CheckoutDetailLine[];
}

export async function getCheckoutSessionWithLines(
  db: Database,
  merchantId: string,
  sessionId: string,
): Promise<CheckoutDetail> {
  const session = await getCheckoutSession(db, merchantId, sessionId);
  const itemRows = await db
    .select()
    .from(checkoutLineItem)
    .where(eq(checkoutLineItem.checkoutSessionId, sessionId))
    .orderBy(desc(checkoutLineItem.createdAt));

  const lines: CheckoutDetailLine[] = itemRows.map((item) => {
    const priceSnap = readPriceSnapshot(item.priceSnapshot);
    const productSnap = readProductSnapshot(item.productSnapshot);
    return {
      id: item.id,
      productId: item.productId,
      priceId: item.priceId,
      productName: productSnap.name,
      productDescription: productSnap.description,
      productImageUrl: productSnap.imageUrl,
      unitAmount: item.unitAmount,
      tokenSymbol: priceSnap.tokenSymbol,
      tokenDecimals: priceSnap.tokenDecimals,
      currency: priceSnap.currency,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    };
  });

  return { session, lines };
}

/**
 * Duplicate a checkout session into a fresh draft: new token, copied line
 * items, reset state/amounts (recomputed from the lines). The source can be in
 * any state. Enforces merchant ownership on the source.
 */
export async function duplicateCheckoutSession(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
): Promise<{ session: CheckoutSessionRow; publicToken: string }> {
  const src = await getCheckoutSessionWithLines(db, merchantId, sessionId);
  if (src.lines.length === 0) {
    throw new ConflictError("Cannot duplicate a checkout with no line items");
  }

  return createCheckoutSession(
    db,
    merchantId,
    {
      lines: src.lines.map((l) => ({
        productId: l.productId,
        priceId: l.priceId,
        quantity: l.quantity,
      })),
      customerEmail: src.session.customerEmail ?? undefined,
      customerName: src.session.customerName ?? undefined,
      successUrl: src.session.successUrl ?? undefined,
      cancelUrl: src.session.cancelUrl ?? undefined,
      expiresAt: src.session.expiresAt ?? undefined,
      paymentMemo: src.session.paymentMemo ?? undefined,
      discount: src.session.discount,
      tax: src.session.tax,
      payoutWalletSnapshot: src.session.payoutWalletSnapshot ?? undefined,
    },
    actorEmail,
  ).then(async ({ session, publicToken }) => {
    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "duplicate",
      entityType: "checkout_session",
      entityId: session.id,
      payload: { sourceId: sessionId },
    });
    return { session, publicToken };
  });
}

/**
 * Re-open an opened session back to a draft so it can be edited again. Only
 * allowed when nothing has been paid (amountPaid === 0), preserving the rule
 * that an opened checkout's settled state is immutable.
 */
export async function reopenCheckoutSessionAsDraft(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
): Promise<CheckoutSessionRow> {
  const session = await getCheckoutSession(db, merchantId, sessionId);
  if (session.state !== "open") {
    throw new InvalidStateError("Only an open checkout can be re-opened to draft");
  }
  if (session.amountPaid > 0n) {
    throw new InvalidStateError(
      "Cannot re-open a checkout that has already received a payment",
    );
  }

  const [updated] = await db
    .update(checkoutSession)
    .set({ state: "draft", updatedAt: new Date() })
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
    action: "reopen",
    entityType: "checkout_session",
    entityId: sessionId,
    payload: { from: "open", to: "draft" },
  });

  return updated;
}

/** Record a "preview" audit event (no state change). */
export async function recordCheckoutPreview(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
): Promise<void> {
  await getCheckoutSession(db, merchantId, sessionId);
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "preview",
    entityType: "checkout_session",
    entityId: sessionId,
    payload: {},
  });
}

/** Record a "copy_link" audit event when the merchant copies the public URL. */
export async function recordCopyLink(
  db: Database,
  merchantId: string,
  sessionId: string,
  actorEmail?: string,
): Promise<void> {
  await getCheckoutSession(db, merchantId, sessionId);
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "copy_link",
    entityType: "checkout_session",
    entityId: sessionId,
    payload: {},
  });
}

// --- Public hosted checkout --------------------------------------------------

export interface PublicCheckoutLine {
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  unitAmountDisplay: string;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
  quantity: number;
  lineTotalDisplay: string;
}

export interface PublicCheckout {
  state: CheckoutSessionState;
  merchantName: string;
  merchantLogoUrl: string | null;
  brandColor: string | null;
  supportEmail: string | null;
  lines: PublicCheckoutLine[];
  subtotalDisplay: string;
  discountDisplay: string;
  taxDisplay: string;
  totalDisplay: string;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
  customerEmail: string | null;
  customerName: string | null;
  expiresAt: string | null;
  paymentMemo: string | null;
  arcNetwork: string;
  successUrl: string | null;
  cancelUrl: string | null;
}

/**
 * Load a checkout for the public hosted page by its raw token. Returns null
 * when no session matches. Never exposes database IDs: only snapshot-derived
 * display data is returned.
 */
export async function loadPublicCheckout(
  db: Database,
  rawToken: string,
): Promise<PublicCheckout | null> {
  const session = await getByPublicToken(db, rawToken);
  if (!session) return null;

  const itemRows = await db
    .select()
    .from(checkoutLineItem)
    .where(eq(checkoutLineItem.checkoutSessionId, session.id))
    .orderBy(asc(checkoutLineItem.createdAt));

  const lines: PublicCheckoutLine[] = itemRows.map((item) => {
    const priceSnap = readPriceSnapshot(item.priceSnapshot);
    const productSnap = readProductSnapshot(item.productSnapshot);
    return {
      productName: productSnap.name,
      productDescription: productSnap.description,
      productImageUrl: productSnap.imageUrl,
      unitAmountDisplay: fromBaseUnits(item.unitAmount, priceSnap.tokenDecimals),
      tokenSymbol: priceSnap.tokenSymbol,
      tokenDecimals: priceSnap.tokenDecimals,
      currency: priceSnap.currency,
      quantity: item.quantity,
      lineTotalDisplay: fromBaseUnits(item.lineTotal, priceSnap.tokenDecimals),
    };
  });

  const firstPrice = readPriceSnapshot(session.priceSnapshot);
  const [profile] = await db
    .select()
    .from(businessProfile)
    .where(eq(businessProfile.merchantId, session.merchantId));
  const merchantSnap = (session.merchantSnapshot ?? {}) as { name?: string };

  return {
    state: session.state,
    merchantName:
      profile?.businessName ?? merchantSnap.name ?? "Checkout",
    merchantLogoUrl: profile?.logoUrl ?? null,
    brandColor: profile?.brandColor ?? null,
    supportEmail: profile?.supportEmail ?? null,
    lines,
    subtotalDisplay: fromBaseUnits(session.subtotal, firstPrice.tokenDecimals),
    discountDisplay: fromBaseUnits(session.discount, firstPrice.tokenDecimals),
    taxDisplay: fromBaseUnits(session.tax, firstPrice.tokenDecimals),
    totalDisplay: fromBaseUnits(session.total, firstPrice.tokenDecimals),
    tokenSymbol: firstPrice.tokenSymbol,
    tokenDecimals: firstPrice.tokenDecimals,
    currency: firstPrice.currency,
    customerEmail: session.customerEmail,
    customerName: session.customerName,
    expiresAt: session.expiresAt ? session.expiresAt.toISOString() : null,
    paymentMemo: session.paymentMemo,
    arcNetwork: session.arcNetwork,
    successUrl: session.successUrl,
    cancelUrl: session.cancelUrl,
  };
}