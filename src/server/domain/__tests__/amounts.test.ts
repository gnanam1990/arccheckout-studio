import { describe, it, expect } from "vitest";
import {
  toBaseUnits,
  fromBaseUnits,
  calculateLineTotal,
  calculateSessionAmounts,
} from "../amounts";
import { InvalidAmountError } from "../errors";

describe("toBaseUnits", () => {
  it("converts a decimal string to integer base units", () => {
    expect(toBaseUnits("12.50", 6)).toBe(12_500_000n);
    expect(toBaseUnits("12", 6)).toBe(12_000_000n);
    expect(toBaseUnits("0.5", 6)).toBe(500_000n);
    expect(toBaseUnits("100", 0)).toBe(100n);
  });

  it("rejects amounts with too many fractional digits", () => {
    expect(() => toBaseUnits("1.2345678", 6)).toThrow(InvalidAmountError);
  });

  it("rejects negative or malformed amounts", () => {
    expect(() => toBaseUnits("-1", 6)).toThrow(InvalidAmountError);
    expect(() => toBaseUnits("abc", 6)).toThrow(InvalidAmountError);
  });
});

describe("fromBaseUnits", () => {
  it("converts base units back to a decimal string", () => {
    expect(fromBaseUnits(12_500_000n, 6)).toBe("12.5");
    expect(fromBaseUnits(12_000_000n, 6)).toBe("12");
    expect(fromBaseUnits(500_000n, 6)).toBe("0.5");
    expect(fromBaseUnits(0n, 6)).toBe("0");
  });

  it("formats high-precision tokens (18 decimals) without trailing zeros", () => {
    expect(fromBaseUnits(1_000_000_000_000_000_000n, 18)).toBe("1");
    expect(fromBaseUnits(1_500_000_000_000_000_000n, 18)).toBe("1.5");
    expect(fromBaseUnits(1_234_567_890_123_456_789n, 18)).toBe("1.234567890123456789");
  });

  it("round-trips decimal -> base units -> decimal across decimals", () => {
    expect(fromBaseUnits(toBaseUnits("12.50", 6), 6)).toBe("12.5");
    expect(fromBaseUnits(toBaseUnits("0.000001", 6), 6)).toBe("0.000001");
    expect(fromBaseUnits(toBaseUnits("3.14", 18), 18)).toBe("3.14");
  });
});

describe("calculateLineTotal", () => {
  it("multiplies unit amount by quantity", () => {
    expect(calculateLineTotal(5_000_000n, 3)).toBe(15_000_000n);
  });

  it("rejects a non-positive quantity", () => {
    expect(() => calculateLineTotal(5_000_000n, 0)).toThrow(InvalidAmountError);
  });

  it("rejects a negative unit amount", () => {
    expect(() => calculateLineTotal(-1n, 1)).toThrow(InvalidAmountError);
  });
});

describe("calculateSessionAmounts", () => {
  it("computes total and amount due", () => {
    const result = calculateSessionAmounts({
      subtotal: 12_000_000n,
      discount: 2_000_000n,
      tax: 600_000n,
    });
    expect(result.total).toBe(10_600_000n);
    expect(result.amountDue).toBe(10_600_000n);
  });

  it("accounts for amount already paid", () => {
    const result = calculateSessionAmounts({
      subtotal: 12_000_000n,
      amountPaid: 4_000_000n,
    });
    expect(result.total).toBe(12_000_000n);
    expect(result.amountDue).toBe(8_000_000n);
  });

  it("rejects a negative subtotal", () => {
    expect(() => calculateSessionAmounts({ subtotal: -1n })).toThrow(
      InvalidAmountError,
    );
  });

  it("rejects a discount greater than the subtotal", () => {
    expect(() =>
      calculateSessionAmounts({ subtotal: 1_000_000n, discount: 2_000_000n }),
    ).toThrow(InvalidAmountError);
  });

  it("rejects a payment greater than the total", () => {
    expect(() =>
      calculateSessionAmounts({
        subtotal: 1_000_000n,
        amountPaid: 2_000_000n,
      }),
    ).toThrow(InvalidAmountError);
  });
});
