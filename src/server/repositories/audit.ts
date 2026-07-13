import { auditEvent } from "../db/schema";
import type { Database } from "../db/client";

export interface AuditInput {
  merchantId?: string;
  actor: string;
  action: string;
  entityType: string;
  entityId?: string;
  payload?: unknown;
}

/** Append an audit event. Payload must be JSON-serializable (no bigints). */
export async function recordAudit(
  db: Database,
  input: AuditInput,
): Promise<void> {
  await db.insert(auditEvent).values({
    merchantId: input.merchantId ?? null,
    actor: input.actor,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    payload: input.payload ?? {},
  });
}
