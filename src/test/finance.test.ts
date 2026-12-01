import { test } from "vitest";
import assert from "node:assert/strict";
import {
  answerLedgerQuestion,
  computeCashHorizon,
  evaluateBudgetPace,
  formatCompactCurrency,
  formatCurrency,
  simulateLoanExtraPayment,
  validateMediaFile,
} from "@/talvo/utils/finance";
import { createDemoSnapshot, createEmptySnapshot } from "@/talvo/data/demoData";

test("formatCurrency and formatCompactCurrency format pt-BR BRL cleanly", () => {
  const full = formatCurrency(529031, "BRL", 0);
  assert.match(full, /529\.031/);
  const compact = formatCompactCurrency(43066, "BRL");
  assert.match(compact, /43,1 mil/);
});

test("computeCashHorizon detects buffer dip and recommends bill reschedule", () => {
  const demo = createDemoSnapshot();
  const operating = demo.accounts.find((a) => a.account_type === "operating")!.balance;
  const horizon = computeCashHorizon(
    operating,
    demo.bills,
    demo.invoices,
    demo.workspace.buffer_amount,
    30,
  );
  assert.equal(horizon.points.length, 30);
  assert.ok(horizon.lowestPoint.balance < demo.workspace.buffer_amount, "Expected dip below buffer");
  assert.ok(horizon.daysUnderBuffer >= 1);
  assert.ok(horizon.recommendation !== null, "Expected recommendation to reschedule Ballast bill");
  assert.ok(horizon.recommendation!.projectedLowest > horizon.lowestPoint.balance);
});

test("evaluateBudgetPace flags over-budget and running-hot categories accurately", () => {
  const demo = createDemoSnapshot();
  const evaluated = evaluateBudgetPace(demo.budgets, 0.63);
  const malt = evaluated.find((b) => b.category === "Malte e grãos")!;
  assert.equal(malt.status, "over");
  assert.equal(malt.overBy, 210);
  const equip = evaluated.find((b) => b.category === "Equipamentos e reparos")!;
  assert.equal(equip.status, "under");
});

test("simulateLoanExtraPayment reduces payoff duration and saves interest", () => {
  const sim = simulateLoanExtraPayment(132631, 7.2, 3700.6, 1000);
  assert.ok(sim.monthsSooner > 0);
  assert.ok(sim.interestSaved > 0);
  assert.ok(sim.newMonths < sim.baseMonths);
});

test("answerLedgerQuestion returns accurate pt-BR answers for demo and empty workspaces", () => {
  const demo = createDemoSnapshot();
  const resDemo = answerLedgerQuestion("Quem nos deve dinheiro?", demo);
  assert.match(resDemo.title, /faturas somam/i);

  const empty = createEmptySnapshot(
    {
      id: "ws-empty",
      name: "Empresa Limpa",
      legal_name: "Empresa Limpa Ltda",
      cnpj: "",
      phone: "",
      address: "",
      billing_email: "oi@limpa.com.br",
      fiscal_year_start: 1,
      currency: "BRL",
      buffer_amount: 50000,
      approval_threshold: 10000,
    },
    "Ana",
    "ana@limpa.com.br",
  );
  const resEmpty = answerLedgerQuestion("Quem nos deve dinheiro?", empty);
  assert.match(resEmpty.title, /em dia/i);
  assert.equal(empty.bills.length, 0);
  assert.equal(empty.transactions.length, 0);
});

test("validateMediaFile enforces MIME allowlist and 5 MB ceiling", () => {
  assert.equal(validateMediaFile({ type: "image/png", size: 1024 }), null);
  assert.equal(validateMediaFile({ type: "application/pdf", size: 2_000_000 }), null);
  assert.ok(validateMediaFile({ type: "application/x-msdownload", size: 1024 }) !== null);
  assert.ok(validateMediaFile({ type: "image/jpeg", size: 6 * 1024 * 1024 }) !== null);
});
