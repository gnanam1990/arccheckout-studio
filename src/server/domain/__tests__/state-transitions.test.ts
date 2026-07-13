import { describe, it, expect } from "vitest";
import {
  canTransitionCheckout,
  assertCheckoutTransition,
  isCheckoutTerminal,
  isCheckoutMutable,
  canArchive,
  canUnarchive,
  assertCanArchive,
  assertCanUnarchive,
  assertActiveConsistency,
  type ProductLifecycle,
} from "../state-transitions";
import { InvalidStateError } from "../errors";

const archived: ProductLifecycle = { active: false, archived: true };
const live: ProductLifecycle = { active: true, archived: false };

describe("checkout session transitions", () => {
  it("allows draft -> open", () => {
    expect(canTransitionCheckout("draft", "open")).toBe(true);
  });

  it("allows open -> terminal states", () => {
    for (const to of ["expired", "cancelled", "completed", "failed"] as const) {
      expect(canTransitionCheckout("open", to)).toBe(true);
    }
  });

  it("forbids leaving terminal states", () => {
    expect(canTransitionCheckout("completed", "open")).toBe(false);
    expect(canTransitionCheckout("expired", "open")).toBe(false);
    expect(canTransitionCheckout("cancelled", "open")).toBe(false);
    expect(canTransitionCheckout("failed", "open")).toBe(false);
  });

  it("forbids reversing transitions", () => {
    expect(canTransitionCheckout("open", "draft")).toBe(false);
    expect(canTransitionCheckout("draft", "completed")).toBe(false);
  });

  it("assertCheckoutTransition throws on invalid moves", () => {
    expect(() => assertCheckoutTransition("completed", "open")).toThrow(
      InvalidStateError,
    );
    expect(() => assertCheckoutTransition("draft", "cancelled")).toThrow(
      InvalidStateError,
    );
  });

  it("identifies terminal and mutable states", () => {
    expect(isCheckoutTerminal("completed")).toBe(true);
    expect(isCheckoutTerminal("open")).toBe(false);
    expect(isCheckoutMutable("draft")).toBe(true);
    expect(isCheckoutMutable("open")).toBe(false);
  });
});

describe("product lifecycle", () => {
  it("can archive a live product but not an archived one", () => {
    expect(canArchive(live)).toBe(true);
    expect(canArchive(archived)).toBe(false);
    expect(() => assertCanArchive(archived)).toThrow(InvalidStateError);
  });

  it("can unarchive an archived product but not a live one", () => {
    expect(canUnarchive(archived)).toBe(true);
    expect(canUnarchive(live)).toBe(false);
    expect(() => assertCanUnarchive(live)).toThrow(InvalidStateError);
  });

  it("forbids an archived product from being active", () => {
    expect(() =>
      assertActiveConsistency({ active: true, archived: true }),
    ).toThrow(InvalidStateError);
    expect(() =>
      assertActiveConsistency({ active: false, archived: true }),
    ).not.toThrow();
  });
});
