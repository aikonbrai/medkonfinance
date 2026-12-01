import { describe, expect, it } from "vitest";
import { centsToDecimalString } from "@/server/medkon/amount";

describe("centsToDecimalString", () => {
  it("converts sale cents exactly", () => expect(centsToDecimalString(1999)).toBe("19.99"));
  it("keeps refunds negative", () => expect(centsToDecimalString(-5)).toBe("-0.05"));
  it("handles large values without float error", () => expect(centsToDecimalString(123456789012)).toBe("1234567890.12"));
});
