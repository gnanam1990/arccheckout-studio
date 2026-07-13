import type { CheckoutSessionState } from "../db/schema/enums";
import { InvalidStateError } from "./errors";

/** Actions recorded in the audit log. */
export const AuditAction = {
  create: "create",
  update: "update",
  archive: "archive",
  unarchive: "unarchive",
  open: "open",
  cancel: "cancel",
  expire: "expire",
  complete: "complete",
  fail: "fail",
} as const;

export type AuditActionValue = (typeof AuditAction)[keyof typeof AuditAction];

/** Checkout session lifecycle transitions. Terminal states have no exits. */
const CHECKOUT_SESSION_TRANSITIONS: Record<
  CheckoutSessionState,
  CheckoutSessionState[]
> = {
  draft: ["open"],
  open: ["expired", "cancelled", "completed", "failed"],
  expired: [],
  completed: [],
  cancelled: [],
  failed: [],
};

const TERMINAL_STATES: ReadonlySet<CheckoutSessionState> = new Set([
  "expired",
  "completed",
  "cancelled",
  "failed",
]);

export function isCheckoutTerminal(state: CheckoutSessionState): boolean {
  return TERMINAL_STATES.has(state);
}

/** A session is mutable only while it is still a draft (before it is opened). */
export function isCheckoutMutable(state: CheckoutSessionState): boolean {
  return state === "draft";
}

export function canTransitionCheckout(
  from: CheckoutSessionState,
  to: CheckoutSessionState,
): boolean {
  if (from === to) return false;
  return CHECKOUT_SESSION_TRANSITIONS[from].includes(to);
}

export function assertCheckoutTransition(
  from: CheckoutSessionState,
  to: CheckoutSessionState,
): void {
  if (!canTransitionCheckout(from, to)) {
    throw new InvalidStateError(
      `Cannot transition checkout session from "${from}" to "${to}"`,
    );
  }
}

// --- Product lifecycle -------------------------------------------------------

export interface ProductLifecycle {
  active: boolean;
  archived: boolean;
}

export function canArchive(product: ProductLifecycle): boolean {
  return !product.archived;
}

export function canUnarchive(product: ProductLifecycle): boolean {
  return product.archived;
}

export function assertCanArchive(product: ProductLifecycle): void {
  if (!canArchive(product)) {
    throw new InvalidStateError("Product is already archived");
  }
}

export function assertCanUnarchive(product: ProductLifecycle): void {
  if (!canUnarchive(product)) {
    throw new InvalidStateError("Product is not archived");
  }
}

/** Archived products cannot be active. */
export function assertActiveConsistency(product: ProductLifecycle): void {
  if (product.archived && product.active) {
    throw new InvalidStateError("An archived product cannot be active");
  }
}
