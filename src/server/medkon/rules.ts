// Pure MEDKON sync rules (no I/O) so they can be unit-tested.
export interface FinancialFields {
  externalId: string; orderNo: number; kind: "sale" | "refund"; amountCents: number;
  date: string; accountLabel: string; status: "posted" | "pending"; settled: boolean;
}

/** Max |cents| that fits talvo NUMERIC(14,2). */
export const MAX_ABS_CENTS = 99_999_999_999_99;

/** Real calendar date check for AAAA-MM-DD (rejects 2026-02-30). */
export function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Canonical string of the fields that decide money; equal string = legitimate resend. */
export function canonicalFinancial(f: FinancialFields): string {
  return [f.externalId, f.orderNo, f.kind, f.amountCents, f.date,
    f.accountLabel.trim().toLowerCase(), f.status, f.settled ? 1 : 0].join("|");
}

/** Discount math in cents, rounded half-up to the cent. */
export function applyDiscountCents(grossCents: number, discountPct: number): number {
  return grossCents - Math.round((grossCents * discountPct) / 100);
}

export type IngestResult =
  | { result: "created"; transactionId: string; balanceApplied: boolean; issue: string | null }
  | { result: "duplicate"; transactionId: string }
  | { result: "conflict"; transactionId: string }
  | { result: "rejected"; reason: "sale_not_found" | "refund_exceeds_sale" };

export function toHttp(r: IngestResult): { status: number; body: Record<string, unknown> } {
  switch (r.result) {
    case "created":
      return { status: 201, body: { ok: true, transactionId: r.transactionId, balanceApplied: r.balanceApplied, pendingAccount: r.issue !== null } };
    case "duplicate":
      return { status: 200, body: { ok: true, duplicate: true, transactionId: r.transactionId } };
    case "conflict":
      return { status: 409, body: { ok: false, error: "Conflict", transactionId: r.transactionId } };
    case "rejected":
      // 422 so the sender keeps it in its queue and retries (e.g. refund arriving before its sale).
      return { status: 422, body: { ok: false, error: r.reason } };
  }
}

/** Whether a MEDKON event may change cash: only confirmed settlement, posted, with a resolved account. */
export function shouldApplyBalance(i: { settled: boolean; status: "posted" | "pending"; accountResolved: boolean; kind: "sale" | "refund"; saleBalanceApplied?: boolean }): boolean {
  const base = i.settled && i.status === "posted" && i.accountResolved;
  return i.kind === "refund" ? base && i.saleBalanceApplied === true : base;
}
