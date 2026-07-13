/** Base class for domain-level errors (validation, state, ownership). */
export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "invalid_amount"
      | "invalid_state"
      | "not_found"
      | "forbidden"
      | "conflict" = "invalid_state",
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string) {
    super(message, "not_found");
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message: string) {
    super(message, "forbidden");
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, "conflict");
    this.name = "ConflictError";
  }
}

export class InvalidStateError extends DomainError {
  constructor(message: string) {
    super(message, "invalid_state");
    this.name = "InvalidStateError";
  }
}

export class InvalidAmountError extends DomainError {
  constructor(message: string) {
    super(message, "invalid_amount");
    this.name = "InvalidAmountError";
  }
}
