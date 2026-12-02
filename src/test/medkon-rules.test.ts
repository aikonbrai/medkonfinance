import { describe, expect, it } from "vitest";
import { applyDiscountCents, canonicalFinancial, isRealDate, shouldApplyBalance, toHttp } from "@/server/medkon/rules";
import { centsToDecimalString } from "@/server/medkon/amount";

const base = { externalId: "medkon:sale:1", orderNo: 1, kind: "sale" as const, amountCents: 15000, date: "2026-12-01", accountLabel: "Caixa", status: "posted" as const, settled: true };

describe("valores de venda", () => {
  it("R$150 sem desconto", () => expect(centsToDecimalString(applyDiscountCents(15000, 0))).toBe("150.00"));
  it("R$150 com 10% = R$135", () => expect(centsToDecimalString(applyDiscountCents(15000, 10))).toBe("135.00"));
  it("R$150 com 15% = R$127,50", () => expect(centsToDecimalString(applyDiscountCents(15000, 15))).toBe("127.50"));
});

describe("idempotência", () => {
  it("reenvio equivalente tem a mesma assinatura", () => expect(canonicalFinancial({ ...base, accountLabel: " caixa " })).toBe(canonicalFinancial(base)));
  it("valor diferente gera conflito", () => expect(canonicalFinancial({ ...base, amountCents: 14999 })).not.toBe(canonicalFinancial(base)));
  it("novo = 201, reenvio = 200, conflito = 409, estorno antes da venda = 422", () => {
    expect(toHttp({ result: "created", transactionId: "t", balanceApplied: true, issue: null }).status).toBe(201);
    expect(toHttp({ result: "duplicate", transactionId: "t" }).status).toBe(200);
    expect(toHttp({ result: "conflict", transactionId: "t" }).status).toBe(409);
    expect(toHttp({ result: "rejected", reason: "sale_not_found" }).status).toBe(422);
  });
});

describe("saldo", () => {
  it("Pix confirmado entra no caixa", () => expect(shouldApplyBalance({ settled: true, status: "posted", accountResolved: true, kind: "sale" })).toBe(true));
  it("cartão não liquidado não entra", () => expect(shouldApplyBalance({ settled: false, status: "posted", accountResolved: true, kind: "sale" })).toBe(false));
  it("pendente não entra", () => expect(shouldApplyBalance({ settled: true, status: "pending", accountResolved: true, kind: "sale" })).toBe(false));
  it("sem conta definida não entra", () => expect(shouldApplyBalance({ settled: true, status: "posted", accountResolved: false, kind: "sale" })).toBe(false));
  it("estorno de venda liquidada sai do caixa", () => expect(shouldApplyBalance({ settled: true, status: "posted", accountResolved: true, kind: "refund", saleBalanceApplied: true })).toBe(true));
  it("cancelar recebível pendente não sai do caixa", () => expect(shouldApplyBalance({ settled: true, status: "posted", accountResolved: true, kind: "refund", saleBalanceApplied: false })).toBe(false));
});

describe("datas", () => {
  it("rejeita data inexistente", () => expect(isRealDate("2026-02-30")).toBe(false));
  it("aceita data real", () => expect(isRealDate("2026-02-28")).toBe(true));
});
