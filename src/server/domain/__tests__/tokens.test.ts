import { describe, it, expect } from "vitest";
import { generatePublicToken, hashToken } from "../tokens";

describe("public checkout tokens", () => {
  it("generates a cs_-prefixed hex token", () => {
    const token = generatePublicToken();
    expect(token).toMatch(/^cs_[0-9a-f]{64}$/);
  });

  it("generates unique tokens across calls", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      seen.add(generatePublicToken());
    }
    expect(seen.size).toBe(100);
  });

  it("hashes a token deterministically with SHA-256", () => {
    const token = generatePublicToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toHaveLength(64);
  });

  it("produces different hashes for different tokens", () => {
    expect(hashToken(generatePublicToken())).not.toBe(hashToken(generatePublicToken()));
  });
});