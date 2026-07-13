import { pgEnum } from "drizzle-orm/pg-core";

/** Roles a member can hold within a merchant account. */
export const merchantRole = pgEnum("merchant_role", [
  "owner",
  "admin",
  "operator",
  "developer",
  "viewer",
]);

/** Lifecycle states for a checkout session. */
export const checkoutSessionState = pgEnum("checkout_session_state", [
  "draft",
  "open",
  "expired",
  "completed",
  "cancelled",
  "failed",
]);

/** Lifecycle states for a payment. */
export const paymentState = pgEnum("payment_state", [
  "pending",
  "submitted",
  "confirming",
  "settled",
  "failed",
  "refunded",
  "partially_refunded",
]);

/** Lifecycle states for a refund request. */
export const refundState = pgEnum("refund_state", [
  "requested",
  "approved",
  "rejected",
  "executed",
]);

/** Delivery status for a webhook attempt. */
export const webhookDeliveryStatus = pgEnum("webhook_delivery_status", [
  "pending",
  "delivered",
  "failed",
]);

export type MerchantRole = (typeof merchantRole.enumValues)[number];
export type CheckoutSessionState =
  (typeof checkoutSessionState.enumValues)[number];
export type PaymentState = (typeof paymentState.enumValues)[number];
export type RefundState = (typeof refundState.enumValues)[number];
export type WebhookDeliveryStatus =
  (typeof webhookDeliveryStatus.enumValues)[number];
