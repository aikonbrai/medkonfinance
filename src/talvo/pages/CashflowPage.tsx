import React, { useMemo, useState } from "react";
import { Link, useLocation } from "../router-compat";
import { ArrowLeftRight, Check, Plus, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, PageStage, SegmentedControl, SplitHeading } from "../components/ui/Primitives";
import { CashHorizonChart } from "../components/charts/CashHorizonChart";
import { openQuickModal } from "../components/layout/AppShell";
import { computeCashHorizon, formatCurrency, formatDateShortBR } from "../utils/finance";

export const CashflowPage: React.FC = () => {
  const crm = useCrm();
  const location = useLocation();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const sub = location.pathname.includes("/income")
    ? "income"
    : location.pathname.includes("/spending")
      ? "spending"
      : "forecast";

  const [daysRange, setDaysRange] = useState<"30" | "60" | "90">("90");
  const [viewMode, setViewMode] = useState<"chart" | "list">("chart");

  const operating = snap.accounts.find((a) => a.account_type === "operating")?.balance ??
    snap.accounts.reduce((s, a) => s + a.balance, 0);

  const horizon = useMemo(
    () =>
      computeCashHorizon(
        operating,
        snap.bills,
        snap.invoices,
        snap.workspace.buffer_amount,
        Number(daysRange) as 30 | 60 | 90,
      ),
    [operating, snap.bills, snap.invoices, snap.workspace.buffer_amount, daysRange],
  );

  const incomeTx = snap.transactions.filter((t) => t.amount > 0);
  const spendTx = snap.transactions.filter((t) => t.amount < 0);

  const spendByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of spendTx) {
      map.set(tx.category, (map.get(tx.category) ?? 0) + Math.abs(tx.amount));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [spendTx]);

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of incomeTx) {
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [incomeTx]);

  return (
    <PageStage routeKey={`cashflow-${sub}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--muted)] font-medium">
            Operacional · o que entra e o que sai do caixa
          </p>
          <SplitHeading text="Fluxo de caixa" className="mt-0.5" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickModal("new_bill")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Adicionar conta
          </button>
          <button
            type="button"
            onClick={() => openQuickModal(snap.accounts.length >= 2 ? "move_money" : "new_account")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4" /> Mover dinheiro
          </button>
        </div>
      </div>

      {/* Subnav */}
      <nav aria-label="Subpáginas de fluxo de caixa" className="flex items-center gap-6 border-b border-[var(--line)]">
        {[
          { id: "forecast", label: "Previsão", to: "/cashflow/forecast" },
          { id: "income", label: "Entradas", to: "/cashflow/income" },
          { id: "spending", label: "Saídas", to: "/cashflow/spending" },
        ].map((t) => (
          <Link
            key={t.id}
            to={t.to}
            className={`pb-3 text-[14px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
              sub === t.id
                ? "border-[var(--text)] text-[var(--text)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {/* FORECAST TAB */}
      {sub === "forecast" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <section data-anim="card" className="xl:col-span-8 talvo-card p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--text)]">Horizonte de Caixa</h2>
                <p className="text-[12.5px] text-[var(--muted)]">
                  Projeção diária combinando contas a pagar, faturas e compromissos fixos
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                  ariaLabel="Modo de visualização"
                  tone="ink"
                  value={viewMode}
                  onChange={(v) => setViewMode(v as "chart" | "list")}
                  options={[
                    { id: "chart", label: "Gráfico" },
                    { id: "list", label: "Lista" },
                  ]}
                />
                <SegmentedControl
                  ariaLabel="Horizonte em dias"
                  tone="citron"
                  value={daysRange}
                  onChange={(v) => setDaysRange(v as "30" | "60" | "90")}
                  options={[
                    { id: "30", label: "30 dias" },
                    { id: "60", label: "60 dias" },
                    { id: "90", label: "90 dias" },
                  ]}
                />
              </div>
            </div>

            {snap.accounts.length === 0 ? (
              <EmptyStateBox
                icon={<TrendingUp className="w-5 h-5" />}
                title="Sem dados de projeção"
                description="Adicione sua conta operacional para projetar o horizonte de 30, 60 ou 90 dias."
                actionLabel="+ Adicionar conta"
                onAction={() => openQuickModal("new_account")}
              />
            ) : viewMode === "chart" ? (
              <>
                <CashHorizonChart
                  horizon={horizon}
                  bufferAmount={snap.workspace.buffer_amount}
                  currency={cur}
                  height={270}
                />
                <div className="flex flex-wrap items-center gap-4 pt-2 text-[12px] text-[var(--muted)] border-t border-[var(--line)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--citron)] border border-[var(--citron-d)]" /> Fatura prevista
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--text)]" /> Conta a pagar
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dashed border-[var(--bad)]" /> Sua reserva mínima
                  </span>
                </div>
              </>
            ) : (
              <div className="divide-y divide-[var(--line)] max-h-[380px] overflow-y-auto">
                {horizon.points
                  .filter((p) => p.events.length > 0)
                  .map((p) => (
                    <div key={p.isoDate} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-bold text-[var(--text)]">{p.label}</div>
                        <div className="text-[12px] text-[var(--muted)]">
                          {p.events.map((e) => e.label).join(" · ")}
                        </div>
                      </div>
                      <div className="text-right font-mono-num">
                        <div className="text-[13.5px] font-bold text-[var(--text)]">{formatCurrency(p.balance, cur)}</div>
                        <div className="text-[11.5px] text-[var(--muted)]">
                          {p.inflow > 0 && <span className="text-[var(--good)] mr-2">+{formatCurrency(p.inflow, cur)}</span>}
                          {p.outflow > 0 && <span className="text-[var(--bad)]">−{formatCurrency(p.outflow, cur)}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* Right Summary & Recommendation */}
          <div className="xl:col-span-4 space-y-4">
            <section data-anim="card" className="talvo-card p-5 space-y-3">
              <h2 className="text-[15px] font-bold text-[var(--text)]">O que move a linha</h2>
              <p className="text-[12px] text-[var(--muted)]">Próximos {daysRange} dias</p>

              <div className="divide-y divide-[var(--line)] text-[13.5px]">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[var(--muted)]">Operacional hoje</span>
                  <span className="font-mono-num font-bold text-[var(--text)]">{formatCurrency(operating, cur)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[var(--muted)]">↓ Previsto entrar</span>
                  <span className="font-mono-num font-bold text-[var(--good)]">+{formatCurrency(horizon.expectedIn, cur)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[var(--muted)]">↑ Previsto sair</span>
                  <span className="font-mono-num font-bold text-[var(--text)]">−{formatCurrency(horizon.goingOut, cur)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="font-bold text-[var(--text)]">Saldo final estimado</span>
                  <span className="font-mono-num font-extrabold text-[var(--text)]">{formatCurrency(horizon.endingBalance, cur)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[var(--bad)] font-semibold">Menor ponto · {horizon.lowestPoint.label}</span>
                  <span className="font-mono-num font-bold text-[var(--bad)]">{formatCurrency(horizon.lowestPoint.balance, cur)}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-[var(--muted)]">Dias abaixo da reserva</span>
                  <span className="font-mono-num font-bold text-[var(--bad)]">{horizon.daysUnderBuffer}</span>
                </div>
              </div>
            </section>

            {horizon.recommendation && (
              <section data-anim="card" className="talvo-card p-5 space-y-3 bg-[var(--citron)]/12 border-[var(--citron-d)]/25">
                <div className="flex items-start gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-[var(--citron)] text-[var(--on-citron)] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-[14.5px] font-bold text-[var(--text)]">Mantenha-se acima da reserva</h3>
                    <p className="text-[12.5px] text-[var(--muted)] mt-1 leading-relaxed">
                      O caixa cai para <strong className="font-mono-num text-[var(--text)]">{formatCurrency(horizon.lowestPoint.balance, cur)}</strong> em {horizon.lowestPoint.label}. Pague esta conta na data de vencimento — ainda em dia — e o menor saldo sobe para{" "}
                      <strong className="font-mono-num text-[var(--good)]">{formatCurrency(horizon.recommendation.projectedLowest, cur)}</strong>.
                    </p>
                  </div>
                </div>
                <div className="talvo-tile p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text)]">{horizon.recommendation.vendorName}</div>
                    <div className="text-[11.5px] text-[var(--muted)] font-mono-num">
                      {formatCurrency(horizon.recommendation.amount, cur)} · {formatDateShortBR(horizon.recommendation.fromDate)} →{" "}
                      <strong className="text-[var(--text)]">{formatDateShortBR(horizon.recommendation.toDate)}</strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    crm.updateBillStatus(
                      horizon.recommendation!.billId,
                      "scheduled",
                      horizon.recommendation!.toDate,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[13px] font-extrabold hover:brightness-95 transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Aplicar reagendamento
                </button>
              </section>
            )}
          </div>
        </div>
      )}

      {/* INCOME TAB */}
      {sub === "income" && (
        <section data-anim="card" className="talvo-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Entradas por fonte</h2>
              <p className="text-[12.5px] text-[var(--muted)]">Total recebido: {formatCurrency(incomeTx.reduce((s, t) => s + t.amount, 0), cur, 2)}</p>
            </div>
            <TrendingUp className="w-5 h-5 text-[var(--good)]" />
          </div>
          {incomeByCategory.length === 0 ? (
            <EmptyStateBox
              icon={<TrendingUp className="w-5 h-5" />}
              title="Nenhuma entrada registrada"
              description="Registre vendas ou recebimentos de faturas para acompanhar a origem da receita."
              actionLabel="+ Lançar entrada"
              onAction={() => openQuickModal("new_tx")}
            />
          ) : (
            <div className="space-y-4">
              {incomeByCategory.map(([cat, total]) => {
                const max = incomeByCategory[0][1] || 1;
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13.5px]">
                      <span className="font-semibold text-[var(--text)]">{cat}</span>
                      <span className="font-mono-num font-bold text-[var(--good)]">+{formatCurrency(total, cur, 2)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--well)] overflow-hidden">
                      <div className="h-full rounded-full bg-[var(--citron-d)]" style={{ width: `${Math.round((total / max) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SPENDING TAB */}
      {sub === "spending" && (
        <section data-anim="card" className="talvo-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Saídas por categoria</h2>
              <p className="text-[12.5px] text-[var(--muted)]">Total desembolsado: {formatCurrency(spendTx.reduce((s, t) => s + Math.abs(t.amount), 0), cur, 2)}</p>
            </div>
            <TrendingDown className="w-5 h-5 text-[var(--muted)]" />
          </div>
          {spendByCategory.length === 0 ? (
            <EmptyStateBox
              icon={<TrendingDown className="w-5 h-5" />}
              title="Nenhuma saída registrada"
              description="As despesas categorizadas aparecerão automaticamente aqui."
              actionLabel="+ Lançar despesa"
              onAction={() => openQuickModal("new_tx")}
            />
          ) : (
            <div className="space-y-4">
              {spendByCategory.map(([cat, total]) => {
                const max = spendByCategory[0][1] || 1;
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13.5px]">
                      <span className="font-semibold text-[var(--text)]">{cat}</span>
                      <span className="font-mono-num font-bold text-[var(--text)]">{formatCurrency(total, cur, 2)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--well)] overflow-hidden">
                      <div className="h-full rounded-full bg-[var(--lavender)]" style={{ width: `${Math.round((total / max) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </PageStage>
  );
};
