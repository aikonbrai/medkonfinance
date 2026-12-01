import type { Bill, BudgetItem, CrmSnapshot, CurrencyCode, Invoice } from "../types/crm";

export function formatCurrency(value: number, currency: CurrencyCode = "BRL", decimals = 0): string {
  const locale = currency === "BRL" ? "pt-BR" : currency === "EUR" ? "de-DE" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactCurrency(value: number, currency: CurrencyCode = "BRL"): string {
  const symbol = currency === "BRL" ? "R$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}${symbol} ${(abs / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${symbol} ${(abs / 1_000).toFixed(1).replace(".", ",")} mil`;
  }
  return `${sign}${symbol} ${Math.round(abs)}`;
}

export function formatDateShortBR(isoDate: string): string {
  if (!isoDate) return "—";
  const parts = isoDate.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
}

export function toInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface HorizonDayPoint {
  dayIndex: number;
  isoDate: string;
  label: string;
  balance: number;
  inflow: number;
  outflow: number;
  events: Array<{
    id: string;
    kind: "in" | "out" | "fixed";
    label: string;
    amount: number;
  }>;
}

export interface CashHorizonResult {
  points: HorizonDayPoint[];
  expectedIn: number;
  goingOut: number;
  endingBalance: number;
  lowestPoint: HorizonDayPoint;
  daysUnderBuffer: number;
  recommendation: {
    billId: string;
    vendorName: string;
    amount: number;
    fromDate: string;
    toDate: string;
    projectedLowest: number;
  } | null;
}

function addDays(baseIso: string, offset: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offset);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function computeCashHorizon(
  operatingBalance: number,
  bills: Bill[],
  invoices: Invoice[],
  bufferAmount: number,
  days: 30 | 60 | 90 = 30,
  baseDateIso = "2026-10-20",
  monthlyFixedPayroll = 36550,
  hasFixedRecurring = true,
): CashHorizonResult {
  const openBills = bills.filter((b) => b.status !== "paid");
  const openInvoices = invoices.filter((i) => i.status !== "paid");

  let running = operatingBalance;
  let expectedIn = 0;
  let goingOut = 0;
  const points: HorizonDayPoint[] = [];

  for (let i = 0; i < days; i++) {
    const iso = addDays(baseDateIso, i);
    let dayIn = 0;
    let dayOut = 0;
    const events: HorizonDayPoint["events"] = [];

    for (const inv of openInvoices) {
      // Only non-overdue invoices are assumed to settle on their due date automatically; overdue ones require follow-up
      if (inv.due_date >= baseDateIso && inv.due_date === iso) {
        dayIn += inv.amount;
        events.push({ id: inv.id, kind: "in", label: inv.customer_name, amount: inv.amount });
      }
    }

    for (const bill of openBills) {
      const payDate = bill.pay_on || bill.due_date;
      const effective = payDate < baseDateIso ? addDays(baseDateIso, 2) : payDate;
      if (effective === iso) {
        dayOut += bill.amount;
        events.push({ id: bill.id, kind: "out", label: bill.vendor_name, amount: bill.amount });
      }
    }

    // Recurring payroll, fixed rent/loan obligations & routine sales estimates when workspace has active activity
    if (hasFixedRecurring && (openBills.length > 0 || openInvoices.length > 0)) {
      if (i > 0 && (i === 10 || i === 24 || i === 38 || i === 52 || i === 66 || i === 80)) {
        dayOut += monthlyFixedPayroll;
        events.push({ id: `pay-${i}`, kind: "fixed", label: "Folha de pagamento", amount: monthlyFixedPayroll });
      }
      if (iso.endsWith("-01")) {
        const fixedRentAndLoan = 24800;
        dayOut += fixedRentAndLoan;
        events.push({ id: `fixed-rent-${iso}`, kind: "fixed", label: "Aluguel e financiamentos", amount: fixedRentAndLoan });
      }
      if (i > 0 && i % 7 === 0) {
        const estSales = 4200;
        dayIn += estSales;
        events.push({ id: `sales-${i}`, kind: "in", label: "Receita recorrente estimada", amount: estSales });
      }
    }

    running = Math.round((running + dayIn - dayOut) * 100) / 100;
    expectedIn += dayIn;
    goingOut += dayOut;

    points.push({
      dayIndex: i,
      isoDate: iso,
      label: formatDateShortBR(iso),
      balance: running,
      inflow: dayIn,
      outflow: dayOut,
      events,
    });
  }

  let lowestPoint = points[0];
  let daysUnderBuffer = 0;
  for (const pt of points) {
    if (pt.balance < lowestPoint.balance) lowestPoint = pt;
    if (pt.balance < bufferAmount) daysUnderBuffer++;
  }

  // Recommendation: find a bill scheduled before its due date whose shift lifts lowestPoint
  let recommendation: CashHorizonResult["recommendation"] = null;
  if (lowestPoint.balance < bufferAmount) {
    const candidate = openBills
      .filter((b) => b.pay_on && b.pay_on < b.due_date && b.pay_on <= lowestPoint.isoDate && b.due_date > lowestPoint.isoDate)
      .sort((a, b) => b.amount - a.amount)[0];

    if (candidate && candidate.pay_on) {
      const simulatedBills = bills.map((b) =>
        b.id === candidate.id ? { ...b, pay_on: candidate.due_date } : b,
      );
      const sim = computeCashHorizon(
        operatingBalance,
        simulatedBills,
        invoices,
        bufferAmount,
        days,
        baseDateIso,
        monthlyFixedPayroll,
        hasFixedRecurring,
      );
      if (sim.lowestPoint.balance > lowestPoint.balance) {
        recommendation = {
          billId: candidate.id,
          vendorName: candidate.vendor_name,
          amount: candidate.amount,
          fromDate: candidate.pay_on,
          toDate: candidate.due_date,
          projectedLowest: sim.lowestPoint.balance,
        };
      }
    }
  }

  return {
    points,
    expectedIn: Math.round(expectedIn),
    goingOut: Math.round(goingOut),
    endingBalance: points[points.length - 1]?.balance ?? operatingBalance,
    lowestPoint,
    daysUnderBuffer,
    recommendation,
  };
}

export type BudgetPaceStatus = "over" | "running_hot" | "on_pace" | "under";

export interface EvaluatedBudget extends BudgetItem {
  pctUsed: number;
  projectedSpend: number;
  status: BudgetPaceStatus;
  overBy: number;
  suggestedLimit: number;
}

export function evaluateBudgetPace(
  budgets: BudgetItem[],
  monthElapsedRatio = 0.63,
): EvaluatedBudget[] {
  const safeRatio = Math.max(0.05, Math.min(1, monthElapsedRatio));
  return budgets.map((item) => {
    const pctUsed = item.monthly_limit > 0 ? Math.round((item.spent_amount / item.monthly_limit) * 100) : 0;
    const projectedSpend = Math.round(item.spent_amount / safeRatio);
    let status: BudgetPaceStatus = "on_pace";
    if (item.spent_amount > item.monthly_limit && item.monthly_limit > 0) {
      status = "over";
    } else if (pctUsed >= Math.round(safeRatio * 100) + 15) {
      status = "running_hot";
    } else if (pctUsed <= Math.round(safeRatio * 100) - 25) {
      status = "under";
    }
    const overBy = Math.max(0, Math.round(item.spent_amount - item.monthly_limit));
    const suggestedLimit = Math.ceil(projectedSpend / 500) * 500;
    return {
      ...item,
      pctUsed,
      projectedSpend,
      status,
      overBy,
      suggestedLimit,
    };
  });
}

export interface LoanSimulation {
  baseMonths: number;
  newMonths: number;
  monthsSooner: number;
  interestSaved: number;
}

export function simulateLoanExtraPayment(
  balanceLeft: number,
  annualRatePct: number,
  monthlyPayment: number,
  extraMonthly: number,
): LoanSimulation {
  if (balanceLeft <= 0 || monthlyPayment <= 0) {
    return { baseMonths: 0, newMonths: 0, monthsSooner: 0, interestSaved: 0 };
  }
  const r = annualRatePct / 100 / 12;

  const run = (payment: number) => {
    let bal = balanceLeft;
    let months = 0;
    let interest = 0;
    while (bal > 0.01 && months < 480) {
      const mInterest = bal * r;
      if (payment <= mInterest) break;
      interest += mInterest;
      bal = bal + mInterest - payment;
      months++;
    }
    return { months, interest };
  };

  const base = run(monthlyPayment);
  const accelerated = run(monthlyPayment + Math.max(0, extraMonthly));
  return {
    baseMonths: base.months,
    newMonths: accelerated.months,
    monthsSooner: Math.max(0, base.months - accelerated.months),
    interestSaved: Math.max(0, Math.round(base.interest - accelerated.interest)),
  };
}

export interface AssistantAnswer {
  title: string;
  summary: string;
  highlights: Array<{ label: string; value: string; tone?: "good" | "bad" | "neutral" }>;
  routeHint?: { label: string; to: string };
}

/**
 * Deterministic local financial Q&A engine ("Pergunte ao Talvo").
 * Computes answers directly from the workspace's live ledger in-browser.
 */
export function answerLedgerQuestion(question: string, snapshot: CrmSnapshot): AssistantAnswer {
  const qNorm = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const cur = snapshot.workspace.currency;
  const totalCash = snapshot.accounts.reduce((s, a) => s + a.balance, 0);
  const operating = snapshot.accounts.find((a) => a.account_type === "operating")?.balance ?? totalCash;

  if (qNorm.includes("deve") || qNorm.includes("receber") || qNorm.includes("fatura") || qNorm.includes("clientes")) {
    const openInv = snapshot.invoices.filter((i) => i.status !== "paid");
    const overdueInv = openInv.filter((i) => i.status === "overdue");
    const total = openInv.reduce((s, i) => s + i.amount, 0);
    if (openInv.length === 0) {
      return {
        title: "Contas a receber em dia",
        summary: "Não há faturas em aberto cadastradas neste workspace no momento.",
        highlights: [{ label: "Total a receber", value: formatCurrency(0, cur), tone: "good" }],
        routeHint: { label: "Abrir Faturas", to: "/payments/invoices" },
      };
    }
    const top = [...openInv].sort((a, b) => b.amount - a.amount).slice(0, 3);
    return {
      title: `${openInv.length} faturas somam ${formatCurrency(total, cur)} a receber`,
      summary: overdueInv.length > 0
        ? `${overdueInv.length} faturas estão vencidas e merecem um lembrete de cobrança hoje.`
        : "Todas as faturas abertas estão dentro do prazo de vencimento.",
      highlights: top.map((i) => ({
        label: `${i.customer_name} (${i.code})`,
        value: formatCurrency(i.amount, cur, 2),
        tone: i.status === "overdue" ? "bad" : "neutral",
      })),
      routeHint: { label: "Ver faturas", to: "/payments/invoices" },
    };
  }

  if (qNorm.includes("menor") || qNorm.includes("baixo") || qNorm.includes("reserva") || qNorm.includes("previsao") || qNorm.includes("caixa")) {
    const horizon = computeCashHorizon(operating, snapshot.bills, snapshot.invoices, snapshot.workspace.buffer_amount, 30);
    const under = horizon.lowestPoint.balance < snapshot.workspace.buffer_amount;
    return {
      title: `Ponto mínimo de caixa: ${formatCurrency(horizon.lowestPoint.balance, cur)} em ${horizon.lowestPoint.label}`,
      summary: under
        ? `O saldo operacional fica abaixo da reserva mínima de ${formatCurrency(snapshot.workspace.buffer_amount, cur)} por ${horizon.daysUnderBuffer} dia(s).`
        : `Seu caixa operacional permanece acima da reserva de ${formatCurrency(snapshot.workspace.buffer_amount, cur)} durante os próximos 30 dias.`,
      highlights: [
        { label: "Saldo operacional hoje", value: formatCurrency(operating, cur) },
        { label: "Entradas previstas (30d)", value: `+${formatCurrency(horizon.expectedIn, cur)}`, tone: "good" },
        { label: "Saídas previstas (30d)", value: `-${formatCurrency(horizon.goingOut, cur)}`, tone: "bad" },
      ],
      routeHint: { label: "Abrir Previsão", to: "/cashflow/forecast" },
    };
  }

  if (qNorm.includes("orcamento") || qNorm.includes("limite") || qNorm.includes("estour")) {
    const evaluated = evaluateBudgetPace(snapshot.budgets);
    const over = evaluated.filter((b) => b.status === "over");
    const hot = evaluated.filter((b) => b.status === "running_hot");
    return {
      title: over.length > 0
        ? `${over.length} categoria(s) acima do limite e ${hot.length} em ritmo acelerado`
        : evaluated.length === 0
          ? "Nenhum orçamento cadastrado"
          : `Todas as ${evaluated.length} categorias estão dentro do teto`,
      summary: over.length > 0
        ? `A categoria ${over[0].category} ultrapassou o orçamento em ${formatCurrency(over[0].overBy, cur)}.`
        : evaluated.length === 0
          ? "Crie limites mensais na tela de Orçamentos para acompanhar o ritmo de gastos."
          : `${hot.length} categoria(s) estão acima do ritmo ideal para o dia do mês.`,
      highlights: evaluated.slice(0, 3).map((b) => ({
        label: b.category,
        value: `${formatCurrency(b.spent_amount, cur)} / ${formatCurrency(b.monthly_limit, cur)} (${b.pctUsed}%)`,
        tone: b.status === "over" ? "bad" : "neutral",
      })),
      routeHint: { label: "Abrir Orçamentos", to: "/budgets" },
    };
  }

  if (qNorm.includes("folha") || qNorm.includes("salario") || qNorm.includes("equipe") || qNorm.includes("pagamento")) {
    const nextRun = snapshot.payrollRuns[0];
    if (!nextRun) {
      return {
        title: "Nenhuma rodada de folha programada",
        summary: `Existem ${snapshot.payrollPeople.length} colaborador(es) cadastrados neste workspace.`,
        highlights: [{ label: "Pessoas na folha", value: String(snapshot.payrollPeople.length) }],
        routeHint: { label: "Abrir Folha", to: "/payroll/runs" },
      };
    }
    return {
      title: `Próxima folha custa ${formatCurrency(nextRun.total_cash_out, cur, 2)}`,
      summary: `Referente ao período ${nextRun.period_label} para ${nextRun.people_count} pessoas (${nextRun.status === "approved" ? "aprovada" : "aguardando aprovação"}).`,
      highlights: [
        { label: "Salário bruto", value: formatCurrency(nextRun.gross_total, cur, 2) },
        { label: "Encargos patronais", value: formatCurrency(nextRun.employer_tax_total, cur, 2) },
        { label: "Saída total de caixa", value: formatCurrency(nextRun.total_cash_out, cur, 2), tone: "bad" },
      ],
      routeHint: { label: "Revisar Folha", to: "/payroll/runs" },
    };
  }

  if (qNorm.includes("conta") || qNorm.includes("vence") || qNorm.includes("pagar") || qNorm.includes("semana")) {
    const openBills = snapshot.bills.filter((b) => b.status !== "paid");
    const total = openBills.reduce((s, b) => s + b.amount, 0);
    const overdue = openBills.filter((b) => b.status === "overdue");
    return {
      title: `${openBills.length} contas em aberto totalizam ${formatCurrency(total, cur)}`,
      summary: overdue.length > 0
        ? `Existem ${overdue.length} conta(s) vencida(s) que exigem atenção imediata.`
        : openBills.length === 0
          ? "Nenhuma conta a pagar pendente neste workspace."
          : "Nenhuma conta vencida no momento.",
      highlights: openBills.slice(0, 3).map((b) => ({
        label: `${b.vendor_name} (${formatDateShortBR(b.due_date)})`,
        value: formatCurrency(b.amount, cur, 2),
        tone: b.status === "overdue" ? "bad" : "neutral",
      })),
      routeHint: { label: "Abrir Contas a Pagar", to: "/payments/bills" },
    };
  }

  if (qNorm.includes("lupulo") || qNorm.includes("malte") || qNorm.includes("gast")) {
    const outTx = snapshot.transactions.filter((t) => t.amount < 0);
    const hopsTx = outTx.filter((t) =>
      t.category.toLowerCase().includes("lúpulo") ||
      t.category.toLowerCase().includes("lupulo") ||
      t.description.toLowerCase().includes("hop") ||
      t.description.toLowerCase().includes("lúpulo"),
    );
    const targetList = hopsTx.length > 0 ? hopsTx : outTx;
    const sum = targetList.reduce((s, t) => s + Math.abs(t.amount), 0);
    return {
      title: hopsTx.length > 0
        ? `Gastos com lúpulo: ${formatCurrency(sum, cur, 2)}`
        : `Total de saídas registradas: ${formatCurrency(sum, cur, 2)}`,
      summary: `Consolidado a partir de ${targetList.length} lançamento(s) no livro-razão do workspace.`,
      highlights: targetList.slice(0, 3).map((t) => ({
        label: `${t.description} (${formatDateShortBR(t.tx_date)})`,
        value: formatCurrency(Math.abs(t.amount), cur, 2),
      })),
      routeHint: { label: "Ver Transações", to: "/accounts/transactions" },
    };
  }

  // Default comprehensive overview
  const monthlyBurn = Math.max(
    1,
    snapshot.budgets.reduce((s, b) => s + b.monthly_limit, 0) || 185000,
  );
  const monthsCover = totalCash > 0 ? (totalCash / monthlyBurn).toFixed(1).replace(".", ",") : "0,0";
  return {
    title: `Caixa consolidado de ${formatCurrency(totalCash, cur)} (${monthsCover} meses de cobertura)`,
    summary: `Leitura instantânea de ${snapshot.transactions.length} transações, ${snapshot.bills.filter((b) => b.status !== "paid").length} contas a pagar e ${snapshot.invoices.filter((i) => i.status !== "paid").length} faturas abertas.`,
    highlights: [
      { label: "Caixa total em contas", value: formatCurrency(totalCash, cur), tone: "good" },
      { label: "Contas a pagar abertas", value: formatCurrency(snapshot.bills.filter((b) => b.status !== "paid").reduce((s, b) => s + b.amount, 0), cur) },
      { label: "Faturas a receber", value: formatCurrency(snapshot.invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.amount, 0), cur), tone: "good" },
    ],
    routeHint: { label: "Ir para Relatórios", to: "/reports" },
  };
}

export const ALLOWED_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export function validateMediaFile(file: { type: string; size: number; name?: string }): string | null {
  if (!ALLOWED_MEDIA_TYPES.has(file.type)) {
    return "Formato não suportado. Envie JPG, PNG, WebP ou PDF.";
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    return "O arquivo deve ter no máximo 5 MB.";
  }
  return null;
}

export function exportToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? "");
    return /[";,\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [
    headers.map(escapeCell).join(";"),
    ...rows.map((r) => r.map(escapeCell).join(";")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
