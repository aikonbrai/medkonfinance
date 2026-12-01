import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "../router-compat";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  Check,
  CreditCard,
  Landmark,
  ListChecks,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, KpiNumber, PageStage, SplitHeading } from "../components/ui/Primitives";
import { CashHorizonChart } from "../components/charts/CashHorizonChart";
import { CostCoverGauge, WeeklyCashBars } from "../components/charts/DataViz";
import { InteractiveCardDeck } from "../components/cards/CardVisual";
import { openQuickModal } from "../components/layout/AppShell";
import {
  computeCashHorizon,
  evaluateBudgetPace,
  formatCompactCurrency,
  formatCurrency,
  formatDateShortBR,
} from "../utils/finance";

export const OverviewPage: React.FC = () => {
  const crm = useCrm();
  const navigate = useNavigate();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const [askInput, setAskInput] = useState("");
  const [activeCardIdx, setActiveCardIdx] = useState(0);

  const totalCash = useMemo(
    () => snap.accounts.reduce((s, a) => s + a.balance, 0),
    [snap.accounts],
  );
  const operatingBalance = useMemo(
    () => snap.accounts.find((a) => a.account_type === "operating")?.balance ?? totalCash,
    [snap.accounts, totalCash],
  );
  const creditAvailable = useMemo(
    () =>
      snap.loans
        .filter((l) => l.kind === "credit_line")
        .reduce((s, l) => s + Math.max(0, l.credit_limit - l.balance_left), 0),
    [snap.loans],
  );

  const horizon = useMemo(
    () =>
      computeCashHorizon(
        operatingBalance,
        snap.bills,
        snap.invoices,
        snap.workspace.buffer_amount,
        30,
      ),
    [operatingBalance, snap.bills, snap.invoices, snap.workspace.buffer_amount],
  );

  const openBillsNeedYou = useMemo(
    () =>
      snap.bills
        .filter((b) => b.status === "overdue" || b.status === "needs_approval" || b.status === "to_review")
        .slice(0, 5),
    [snap.bills],
  );

  const overdueInvoices = useMemo(
    () => snap.invoices.filter((i) => i.status === "overdue").slice(0, 3),
    [snap.invoices],
  );

  const totalReceivable = useMemo(
    () => snap.invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.amount, 0),
    [snap.invoices],
  );

  const evaluatedBudgets = useMemo(
    () => evaluateBudgetPace(snap.budgets, 0.63).sort((a, b) => b.pctUsed - a.pctUsed),
    [snap.budgets],
  );

  const monthlyBurn = useMemo(() => {
    const sum = snap.budgets.reduce((s, b) => s + b.monthly_limit, 0);
    return sum > 0 ? sum : 0;
  }, [snap.budgets]);

  const costCoverMonths = monthlyBurn > 0 ? totalCash / monthlyBurn : 0;

  const weeklyData = useMemo(() => {
    if (snap.transactions.length === 0) return [];
    return [
      { week: "31/08", inflow: 48200, outflow: 36400 },
      { week: "07/09", inflow: 62500, outflow: 24800 },
      { week: "14/09", inflow: 58400, outflow: 51200 },
      { week: "21/09", inflow: 49800, outflow: 33900 },
      { week: "28/09", inflow: 46100, outflow: 41600 },
      { week: "05/10", inflow: 64200, outflow: 38200 },
      { week: "12/10", inflow: 57900, outflow: 44100 },
      { week: "19/10", inflow: 41300, outflow: 18900 },
    ];
  }, [snap.transactions.length]);

  const isCleanWorkspace =
    snap.accounts.length === 0 &&
    snap.transactions.length === 0 &&
    snap.bills.length === 0 &&
    snap.invoices.length === 0;

  const activeCard = snap.cards[activeCardIdx % Math.max(1, snap.cards.length)];
  const firstName = crm.userName.split(" ")[0] || "Olá";
  const pendingCount = openBillsNeedYou.length + overdueInvoices.length;
  const openCloseTasks = snap.closeTasks.filter((t) => !t.done);

  const handleAskSubmit = (qText?: string) => {
    const finalQ = (qText ?? askInput).trim();
    if (!finalQ) return;
    navigate(`/assistant?q=${encodeURIComponent(finalQ)}`);
  };

  return (
    <PageStage routeKey="overview">
      {/* HERO GREETING + INLINE ASK BAR */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pt-1 pb-1">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[12px] font-semibold text-[var(--muted)]">
            <Calendar className="w-3.5 h-3.5" />
            <span>
              {new Date().toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </span>
          </div>
          <SplitHeading text={`Bom dia, ${firstName}`} />
          <p className="text-[14px] text-[var(--muted)] max-w-2xl leading-relaxed">
            {isCleanWorkspace ? (
              <>
                Seu workspace <strong className="text-[var(--text)]">{snap.workspace.name}</strong> está limpo e pronto. Comece adicionando uma conta bancária, cadastrando contas a pagar ou emitindo faturas.
              </>
            ) : (
              <>
                <strong className="text-[var(--text)]">{pendingCount} pagamentos</strong> precisam de você,{" "}
                <strong className="text-[var(--text)] font-mono-num">{formatCurrency(totalReceivable, cur)}</strong> a receber
                {horizon.lowestPoint.balance < snap.workspace.buffer_amount ? (
                  <>
                    {" "}e o caixa{" "}
                    <Link to="/cashflow/forecast" className="font-bold text-[var(--bad)] underline decoration-[var(--bad)]/40 underline-offset-2">
                      cai abaixo da reserva perto de {horizon.lowestPoint.label}
                    </Link>
                    .
                  </>
                ) : (
                  <> e o caixa segue acima da reserva mínima nos próximos 30 dias.</>
                )}
              </>
            )}
          </p>
        </div>

        {/* Inline Ask Talvo quick widget */}
        <div className="talvo-card p-3 sm:p-3.5 w-full xl:w-[440px] shrink-0 space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskSubmit();
            }}
            className="flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[var(--citron-d)] shrink-0 ml-1" />
            <input
              type="text"
              value={askInput}
              onChange={(e) => setAskInput(e.target.value)}
              placeholder="Quem nos deve dinheiro?"
              aria-label="Perguntar ao Talvo"
              className="flex-1 bg-transparent text-[13.5px] text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none min-w-0"
            />
            <button
              type="submit"
              aria-label="Enviar pergunta"
              className="w-8 h-8 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          <div className="flex flex-wrap items-center gap-1.5">
            {["Quem nos deve?", "Menor saldo?", "Orçamentos?"].map((qText) => (
              <button
                key={qText}
                type="button"
                onClick={() => handleAskSubmit(qText)}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[11.5px] font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--line-2)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {qText}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CLEAN WORKSPACE ONBOARDING BANNER (ONLY FOR FRESH WORKSPACES) */}
      {isCleanWorkspace && (
        <div data-anim="card" className="talvo-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-[17px] font-bold text-[var(--text)]">Configure seu novo workspace financeiro</h2>
            <p className="text-[13.5px] text-[var(--muted)]">
              Seu painel começa zerado. Escolha sua primeira ação para acompanhar seus números em tempo real.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openQuickModal("new_account")}
              className="px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer"
            >
              + Adicionar conta
            </button>
            <button
              type="button"
              onClick={() => openQuickModal("new_bill")}
              className="px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] cursor-pointer"
            >
              + Nova conta a pagar
            </button>
            <button
              type="button"
              onClick={() => openQuickModal("new_invoice")}
              className="px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] cursor-pointer"
            >
              + Nova fatura
            </button>
          </div>
        </div>
      )}

      {/* ROW 1: CASH ON HAND (INK HERO CARD) + NEXT 30 DAYS FORECAST */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Cash on hand dark card */}
        <section data-anim="card" className="xl:col-span-5 talvo-card-ink p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center text-white/80">
                  <Wallet className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-white leading-tight">Caixa disponível</h2>
                  <p className="text-[12px] text-white/55">Contas + tesouraria, agora</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openQuickModal(snap.accounts.length >= 2 ? "move_money" : "new_account")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[12.5px] font-extrabold hover:brightness-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {snap.accounts.length >= 2 ? "Mover dinheiro" : "Adicionar conta"}
              </button>
            </div>

            <div className="mt-5 text-[40px] sm:text-[46px] font-extrabold tracking-[-0.03em] leading-none text-white">
              <KpiNumber value={totalCash} formatter={(n) => formatCurrency(Math.round(n), cur, 0)} />
            </div>

            {/* Proportional multi-segment horizontal bar */}
            {snap.accounts.length > 0 && totalCash > 0 && (
              <div className="mt-5 flex items-center gap-1.5 h-2.5">
                {snap.accounts.map((acc) => {
                  const pct = Math.max(6, Math.round((Math.max(0, acc.balance) / totalCash) * 100));
                  const barColor =
                    acc.account_type === "operating"
                      ? "var(--citron)"
                      : acc.account_type === "tax_reserve"
                        ? "var(--lavender)"
                        : "var(--sky)";
                  return (
                    <div
                      key={acc.id}
                      style={{ width: `${pct}%`, background: barColor }}
                      className="h-full rounded-full transition-all duration-500"
                      title={`${acc.name}: ${pct}%`}
                    />
                  );
                })}
              </div>
            )}

            {/* Account breakdown rows */}
            <div className="mt-5 space-y-2.5">
              {snap.accounts.length === 0 ? (
                <p className="text-[13px] text-white/55 py-3">
                  Nenhuma conta bancária cadastrada ainda.
                </p>
              ) : (
                snap.accounts.map((acc) => {
                  const pct = totalCash > 0 ? Math.round((acc.balance / totalCash) * 100) : 0;
                  const dotColor =
                    acc.account_type === "operating"
                      ? "var(--citron)"
                      : acc.account_type === "tax_reserve"
                        ? "var(--lavender)"
                        : "var(--sky)";
                  return (
                    <Link
                      key={acc.id}
                      to={acc.account_type === "treasury" ? "/treasury" : "/accounts/balances"}
                      className="flex items-center justify-between gap-3 py-1.5 px-2 -mx-2 rounded-xl hover:bg-white/[0.06] transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span style={{ background: dotColor }} className="w-2.5 h-2.5 rounded-full shrink-0" />
                        <span className="text-[13.5px] font-medium text-white/90 truncate">
                          {acc.name} <span className="text-white/45 font-mono-num">••{acc.mask}</span>
                        </span>
                      </span>
                      <span className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-num text-[14px] font-bold text-white">
                          {formatCurrency(acc.balance, cur)}
                        </span>
                        <span className="font-mono-num text-[12px] text-white/50 w-9 text-right">
                          {pct}%
                        </span>
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className="text-white/60">
              Este mês{" "}
              <strong className="font-mono-num text-white ml-1">
                {formatCurrency(horizon.expectedIn - horizon.goingOut, cur)} líq.
              </strong>
            </span>
            <span className="text-white/60">
              Crédito disponível{" "}
              <strong className="font-mono-num text-white ml-1">
                {formatCurrency(creditAvailable, cur)}
              </strong>
            </span>
          </div>
        </section>

        {/* Next 30 days forecast */}
        <section data-anim="card" className="xl:col-span-7 talvo-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text)] leading-tight">Próximos 30 dias</h2>
                <p className="text-[12px] text-[var(--muted)]">Saldo operacional, cada conta e fatura no seu dia</p>
              </div>
            </div>
            <Link
              to="/cashflow/forecast"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12.5px] font-semibold text-[var(--text)] hover:border-[var(--line-2)] transition-colors whitespace-nowrap shrink-0"
            >
              Abrir previsão <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {snap.accounts.length === 0 ? (
            <EmptyStateBox
              icon={<TrendingUp className="w-5 h-5" />}
              title="Sem projeção de caixa"
              description="Cadastre uma conta operacional e suas contas a pagar ou receber para visualizar a curva de 30 dias."
              actionLabel="+ Adicionar conta"
              onAction={() => openQuickModal("new_account")}
            />
          ) : (
            <>
              <CashHorizonChart
                horizon={horizon}
                bufferAmount={snap.workspace.buffer_amount}
                currency={cur}
                height={196}
                compact
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="talvo-tile px-3.5 py-2.5">
                  <div className="text-[11.5px] font-medium text-[var(--muted)]">↓ Previsto entrar</div>
                  <div className="text-[17px] font-extrabold font-mono-num text-[var(--text)] mt-0.5">
                    {formatCurrency(horizon.expectedIn, cur)}
                  </div>
                </div>
                <div className="talvo-tile px-3.5 py-2.5">
                  <div className="text-[11.5px] font-medium text-[var(--muted)]">↑ Previsto sair</div>
                  <div className="text-[17px] font-extrabold font-mono-num text-[var(--text)] mt-0.5">
                    {formatCurrency(horizon.goingOut, cur)}
                  </div>
                </div>
                <div
                  className={`rounded-[14px] px-3.5 py-2.5 border ${
                    horizon.lowestPoint.balance < snap.workspace.buffer_amount
                      ? "bg-[var(--bad)]/8 border-[var(--bad)]/25"
                      : "bg-[var(--surface-2)] border-[var(--line)]"
                  }`}
                >
                  <div
                    className={`text-[11.5px] font-semibold ${
                      horizon.lowestPoint.balance < snap.workspace.buffer_amount
                        ? "text-[var(--bad)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    Menor saldo
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span
                      className={`text-[17px] font-extrabold font-mono-num ${
                        horizon.lowestPoint.balance < snap.workspace.buffer_amount
                          ? "text-[var(--bad)]"
                          : "text-[var(--text)]"
                      }`}
                    >
                      {formatCurrency(horizon.lowestPoint.balance, cur)}
                    </span>
                    <span className="text-[11.5px] text-[var(--muted)]">{horizon.lowestPoint.label}</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* ROW 2: IN & OUT BY WEEK + COMPANY CARDS DECK + COST COVER GAUGE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* In & Out by week */}
        <section data-anim="card" className="talvo-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--text)]">Entradas e saídas por semana</h2>
              <p className="text-[12px] text-[var(--muted)]">Últimas 8 semanas · sem transferências internas</p>
            </div>
            <Link to="/cashflow/income" aria-label="Abrir fluxo de entradas" className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          {weeklyData.length === 0 ? (
            <EmptyStateBox
              icon={<TrendingUp className="w-5 h-5" />}
              title="Sem histórico semanal"
              description="Lance transações para comparar entradas e saídas semana a semana."
              actionLabel="+ Lançar transação"
              onAction={() => openQuickModal("new_tx")}
            />
          ) : (
            <WeeklyCashBars data={weeklyData} currency={cur} />
          )}
        </section>

        {/* Interactive Stacked Company Cards */}
        <section data-anim="card" className="talvo-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
                <CreditCard className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text)]">Cartões da empresa</h2>
                <p className="text-[12px] text-[var(--muted)]">Clique em um cartão para trazer à frente</p>
              </div>
            </div>
            <Link
              to="/accounts/cards"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-semibold text-[var(--text)] whitespace-nowrap shrink-0"
            >
              Todos ({snap.cards.length}) →
            </Link>
          </div>

          {snap.cards.length === 0 ? (
            <EmptyStateBox
              icon={<CreditCard className="w-5 h-5" />}
              title="Nenhum cartão emitido"
              description="Emita cartões físicos ou virtuais com limites mensais por equipe."
              actionLabel="+ Emitir cartão"
              onAction={() => openQuickModal("new_card")}
            />
          ) : (
            <>
              <InteractiveCardDeck
                cards={snap.cards}
                activeIndex={activeCardIdx}
                onSelectIndex={setActiveCardIdx}
              />
              {activeCard && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[var(--text)] truncate">
                        {activeCard.label} <span className="font-mono-num text-[var(--muted)]">••{activeCard.last4}</span>
                      </div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {activeCard.holder_name} · {activeCard.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={activeCard.frozen}
                      aria-label={`Congelar cartão ${activeCard.label}`}
                      onClick={() => crm.toggleCardFreeze(activeCard.id)}
                      className={`w-10 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                        activeCard.frozen ? "bg-[var(--bad)]" : "bg-[var(--line-2)]"
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                          activeCard.frozen ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[12px] font-mono-num">
                    <span className="font-bold text-[var(--text)]">
                      {formatCurrency(activeCard.spent_month, cur)}{" "}
                      <span className="font-normal text-[var(--muted)]">de {formatCurrency(activeCard.monthly_limit, cur)}</span>
                    </span>
                    <span className="text-[var(--muted)]">
                      {formatCurrency(Math.max(0, activeCard.monthly_limit - activeCard.spent_month), cur)} livre
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--citron-d)] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((activeCard.spent_month / Math.max(1, activeCard.monthly_limit)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Cost Cover Radial Gauge */}
        <section data-anim="card" className="talvo-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text)]">Cobertura de custos</h2>
                <p className="text-[12px] text-[var(--muted)]">Meses de despesas que o caixa suporta sem vendas</p>
              </div>
            </div>
            <Link to="/reports" aria-label="Abrir relatórios" className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <CostCoverGauge months={costCoverMonths} />

          <p className="text-[12.5px] text-[var(--muted)] text-center leading-relaxed">
            {monthlyBurn > 0 ? (
              <>
                <strong className="text-[var(--text)]">{costCoverMonths.toFixed(1).replace(".", ",")} meses</strong> de aluguel, folha, insumos e parcelas.
                <br />
                Base mensal orçada de <span className="font-mono-num">{formatCurrency(monthlyBurn, cur)}</span>.
              </>
            ) : (
              "Cadastre saldos bancários e orçamentos para calcular sua cobertura mensal de caixa."
            )}
          </p>
        </section>
      </div>

      {/* ROW 3: NEEDS YOU + BUDGETS BY PACE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Needs You */}
        <section data-anim="card" className="xl:col-span-7 talvo-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
                <Bell className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text)]">Precisa de você</h2>
                <p className="text-[12px] text-[var(--muted)]">Aprove, pague ou cobre sem sair desta tela</p>
              </div>
            </div>
            <Link
              to="/payments/bills"
              className="px-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-semibold text-[var(--text)] whitespace-nowrap"
            >
              Contas →
            </Link>
          </div>

          {openBillsNeedYou.length === 0 && overdueInvoices.length === 0 ? (
            <EmptyStateBox
              icon={<Check className="w-5 h-5" />}
              title="Nenhuma pendência crítica"
              description="Todas as contas e faturas urgentes estão em dia."
              actionLabel="+ Nova conta a pagar"
              onAction={() => openQuickModal("new_bill")}
            />
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {openBillsNeedYou.map((bill) => (
                <div key={bill.id} data-anim="row" className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-bold text-[var(--text)] flex items-center justify-center shrink-0">
                      {bill.vendor_initials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[var(--text)] truncate">{bill.vendor_name}</div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {bill.description} · venc. {formatDateShortBR(bill.due_date)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-[11.5px] font-semibold ${
                        bill.status === "overdue"
                          ? "text-[var(--bad)]"
                          : bill.status === "needs_approval"
                            ? "text-[var(--warn)]"
                            : "text-[var(--muted)]"
                      }`}
                    >
                      {bill.status === "overdue"
                        ? "Vencida"
                        : bill.status === "needs_approval"
                          ? "Aprovar"
                          : "Revisar"}
                    </span>
                    <span className="font-mono-num text-[14px] font-bold text-[var(--text)] min-w-[92px] text-right">
                      {formatCurrency(bill.amount, cur, 2)}
                    </span>
                    {bill.status === "needs_approval" ? (
                      <button
                        type="button"
                        onClick={() => crm.updateBillStatus(bill.id, "scheduled")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[12px] font-bold hover:opacity-90 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" /> Aprovar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => crm.updateBillStatus(bill.id, "paid")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12px] font-semibold text-[var(--text)] hover:border-[var(--text)] cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3 h-3" /> Pagar agora
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {overdueInvoices.map((inv) => (
                <div key={inv.id} data-anim="row" className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-bold text-[var(--text)] flex items-center justify-center shrink-0">
                      {inv.customer_initials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[var(--text)] truncate">{inv.customer_name}</div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {inv.code} · fatura em atraso
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11.5px] font-semibold text-[var(--bad)]">Vencida</span>
                    <span className="font-mono-num text-[14px] font-bold text-[var(--good)] min-w-[92px] text-right">
                      +{formatCurrency(inv.amount, cur, 2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => crm.remindInvoice(inv.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12px] font-semibold text-[var(--text)] hover:border-[var(--text)] cursor-pointer whitespace-nowrap"
                    >
                      <Mail className="w-3 h-3" /> Cobrar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Budgets by pace */}
        <section data-anim="card" className="xl:col-span-5 talvo-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
                <Target className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[var(--text)]">Orçamentos por ritmo</h2>
                <p className="text-[12px] text-[var(--muted)]">63% do mês decorrido — o traço marca o ritmo ideal</p>
              </div>
            </div>
            <Link
              to="/budgets"
              className="px-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-semibold text-[var(--text)] whitespace-nowrap"
            >
              Orçamentos →
            </Link>
          </div>

          {evaluatedBudgets.length === 0 ? (
            <EmptyStateBox
              icon={<Target className="w-5 h-5" />}
              title="Nenhum orçamento ativo"
              description="Defina tetos mensais por categoria para acompanhar o ritmo de gastos."
              actionLabel="Configurar orçamentos"
              onAction={() => navigate("/budgets")}
            />
          ) : (
            <div className="space-y-4">
              {evaluatedBudgets.slice(0, 6).map((b) => {
                const fillColor =
                  b.status === "over"
                    ? "var(--bad)"
                    : b.status === "running_hot"
                      ? "var(--amber)"
                      : "var(--good)";
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-[var(--text)] truncate">{b.category}</span>
                      <span className="font-mono-num text-[12.5px] shrink-0">
                        <strong className={b.status === "over" ? "text-[var(--bad)]" : "text-[var(--text)]"}>
                          {formatCurrency(b.spent_amount, cur)}
                        </strong>{" "}
                        <span className="text-[var(--muted)]">/ {formatCurrency(b.monthly_limit, cur)}</span>
                      </span>
                    </div>
                    <div className="relative h-2 rounded-full bg-[var(--well)]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, b.pctUsed)}%`, background: fillColor }}
                      />
                      <span
                        title="Ritmo esperado (63%)"
                        style={{ left: "63%" }}
                        className="absolute -top-1 bottom-[-4px] w-[2px] bg-[var(--text)] rounded-full opacity-75"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ROW 4: RECENT TRANSACTIONS + CLOSE CHECKLIST + TEAM ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Recent transactions */}
        <section data-anim="card" className="talvo-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-[var(--text)]">Transações recentes</h2>
            <Link to="/accounts/transactions" className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--text)]">
              Ver todas →
            </Link>
          </div>
          {snap.transactions.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)] py-6 text-center">Nenhuma transação registrada.</p>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {snap.transactions.slice(0, 5).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--text)] truncate">{tx.description}</div>
                    <div className="text-[11.5px] text-[var(--muted)] truncate">
                      {tx.category} · {formatDateShortBR(tx.tx_date)}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-[13px] font-bold shrink-0 ${
                      tx.amount >= 0 ? "text-[var(--good)]" : "text-[var(--text)]"
                    }`}
                  >
                    {tx.amount >= 0 ? "+" : "−"}
                    {formatCurrency(Math.abs(tx.amount), cur, 2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Month-end close quick checklist */}
        <section data-anim="card" className="talvo-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-[var(--muted)]" />
              <h2 className="text-[15px] font-bold text-[var(--text)]">Fechamento mensal</h2>
            </div>
            <Link to="/close" className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--text)]">
              {openCloseTasks.length} abertas →
            </Link>
          </div>
          {snap.closeTasks.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)] py-6 text-center">Nenhuma tarefa de fechamento cadastrada.</p>
          ) : (
            <div className="space-y-2">
              {snap.closeTasks.slice(0, 4).map((task) => (
                <label
                  key={task.id}
                  className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => crm.toggleCloseTask(task.id)}
                    className="mt-1 accent-[var(--ink)] w-4 h-4 rounded cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className={`text-[13px] font-semibold ${task.done ? "line-through text-[var(--faint)]" : "text-[var(--text)]"}`}>
                      {task.title}
                    </div>
                    <div className="text-[11.5px] text-[var(--muted)]">
                      {task.owner_name} · {task.due_label}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>

        {/* Team activity */}
        <section data-anim="card" className="talvo-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-[var(--text)]">Atividade da equipe</h2>
            <Landmark className="w-4 h-4 text-[var(--muted)]" />
          </div>
          {snap.activity.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)] py-6 text-center">As movimentações da equipe aparecerão aqui.</p>
          ) : (
            <div className="space-y-3">
              {snap.activity.slice(0, 5).map((act) => (
                <div key={act.id} className="flex items-start gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-bold text-[var(--text)] flex items-center justify-center shrink-0 mt-0.5">
                    {act.actor_initials}
                  </span>
                  <div className="min-w-0 text-[12.5px] leading-snug">
                    <Link to={act.target_route} className="text-[var(--text)] hover:underline">
                      <strong>{act.actor_name}</strong> {act.message}
                    </Link>
                    <div className="text-[11px] text-[var(--faint)] mt-0.5">{act.created_at}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageStage>
  );
};
