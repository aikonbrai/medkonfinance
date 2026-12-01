/** Converts integer cents to an exact decimal string (no float math), e.g. -1505 -> "-15.05". */
export function centsToDecimalString(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error("amountCents must be an integer");
  const neg = cents < 0;
  const digits = String(Math.abs(cents)).padStart(3, "0");
  return `${neg ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}
