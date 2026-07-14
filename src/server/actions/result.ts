import { DomainError } from "../domain/errors";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Map a thrown error to the failure branch of an ActionResult. */
export function errorResult(
  error: unknown,
  fieldErrors?: Record<string, string>,
): ActionResult<never> {
  if (error instanceof DomainError) {
    return { ok: false, error: error.message, fieldErrors };
  }
  const message =
    error instanceof Error ? error.message : "Unexpected error";
  return { ok: false, error: message, fieldErrors };
}

export function okResult<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}