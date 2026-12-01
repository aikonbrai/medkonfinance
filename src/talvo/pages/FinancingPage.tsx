import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "../router-compat";
import { Briefcase, Calendar, Plus, Sparkles, TrendingDown } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import {
  EmptyStateBox,
  KpiNumber,
  PageStage,
  SegmentedControl,
  SplitHeading,
  TalvoModal,
} from "../components/ui/Primitives";
import { formatCurrency, formatDateShortBR, simulateLoanExtraPayment } from "../utils/finance";

export const FinancingPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = location.pathname.includes("/credit") ? "credit" : "loans";

  const loansOnly = useMemo(() => snap.loans.filter((l) => l.kind === "loan"), [snap.loans]);
  const creditLines = useMemo(() => snap.loans.filter((l) => l.kind === "credit_line"), [snap.loans]);

  const [selectedLoanId, setSelectedLoanId] = useState<string>("");
  const [extraMonthly, setExtraMonthly] = useState<number>(1000);
  const [modalOpen, setModalOpen] = useState(false);

  // New loan form state
  const [name, setName] = useState("");
  const [lender, setLender] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<"loan" | "credit_line">("loan");
  const [borrowedAmount, setBorrowedAmount] = useState("120000");
  const [ratePct, setRatePct] = useState("9.4");
  const [monthlyPayment, setMonthlyPayment] = useState("3900");
  const [totalPayments, setTotalPayments] = useState("36");

  const activeLoan = useMemo(() => {
    const found = loansOnly.find((l) => l.id === selectedLoanId);
    return found ?? loansOnly[0] ?? null;
  }, [loansOnly, selectedLoanId]);

  const totalDebt = useMemo(
    () => snap.loans.reduce((s, l) => s + l.balance_left, 0),
    [snap.loans],
  );
  const monthlyObligation = useMemo(
    () => loansOnly.reduce((s, l) => s + l.monthly_payment, 0),
    [loansOnly],
  );
  const totalCreditLimit = useMemo(
    () => creditLines.reduce((s, l) => s + l.credit_limit, 0),
    [creditLines],
  );
  const totalCreditUsed = useMemo(
    () => creditLines.reduce((s, l) => s + l.balance_left, 0),
    [creditLines],
  );

  const sim = useMemo(() => {
    if (!activeLoan) return null;
    return simulateLoanExtraPayment(
      activeLoan.balance_left,
      activeLoan.rate_pct,
      activeLoan.monthly_payment,
      extraMonthly,
    );
  }, [activeLoan, extraMonthly]);

  const nextSchedule = useMemo(() => {
    if (!activeLoan) return [];
    const rows: Array<{ n: number; date: string; payment: number; principal: number; interest: number; balance: number }> = [];
    let bal = activeLoan.balance_left;
    const monthlyRate = activeLoan.rate_pct / 100 / 12;
    const baseParts = (activeLoan.next_payment_date || "2026-11-15").split("-").map(Number);
    for (let i = 0; i < 6 && bal > 0.01; i++) {
      const dt = new Date(baseParts[0] || 2026, (baseParts[1] || 11) - 1 + i, baseParts[2] || 15);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      const interest = bal * monthlyRate;
      const pmt = Math.min(bal + interest, activeLoan.monthly_payment);
      const principal = Math.max(0, pmt - interest);
      bal = Math.max(0, bal - principal);
      rows.push({
        n: activeLoan.payments_made + i + 1,
        date: formatDateShortBR(iso),
        payment: pmt,
        principal,
        interest,
        balance: bal,
      });
    }
    return rows;
  }, [activeLoan]);

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !lender.trim()) return;
    const amt = Math.max(0, Number(borrowedAmount) || 0);
    await crm.createLoan({
      name: name.trim(),
      lender: lender.trim(),
      description: description.trim() || "Contrato corporativo",
      kind,
      borrowedAmount: kind === "loan" ? amt : 0,
      balanceLeft: kind === "loan" ? amt : 0,
      creditLimit: kind === "credit_line" ? amt : 0,
      ratePct: Math.max(0, Number(ratePct) || 0),
      monthlyPayment: kind === "loan" ? Math.max(0, Number(monthlyPayment) || 0) : 0,
      totalPayments: kind === "loan" ? Math.max(1, Number(totalPayments) || 24) : 0,
    });
    setModalOpen(false);
    setName("");
    setLender("");
    setDescription("");
  };

  return (
    <PageStage routeKey={`financing-${activeTab}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Financiamentos" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Empréstimos de longo prazo, cronograma de amortização e linhas de crédito rotativo.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <SegmentedControl
            ariaLabel="Seções de financiamentos"
            value={activeTab}
            onChange={(id) => navigate(id === "credit" ? "/financing/credit" : "/financing/loans")}
            options={[
              { id: "loans", label: "Empréstimos", count: loansOnly.length },
              { id: "credit", label: "Linha de crédito", count: creditLines.length },
            ]}
          />
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo contrato
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Saldo devedor total</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            <KpiNumber value={totalDebt} formatter={(n) => formatCurrency(n, cur, 0)} />
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            {loansOnly.length} empréstimo(s) ativo(s)
          </div>
        </div>
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Parcelas mensais</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            <KpiNumber value={monthlyObligation} formatter={(n) => formatCurrency(n, cur, 0)} />
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            Incluído automaticamente na previsão de caixa
          </div>
        </div>
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Crédito disponível</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--good)] mt-1">
            <KpiNumber value={Math.max(0, totalCreditLimit - totalCreditUsed)} formatter={(n) => formatCurrency(n, cur, 0)} />
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            De {formatCurrency(totalCreditLimit, cur, 0)} em linhas aprovadas
          </div>
        </div>
      </div>

      {activeTab === "loans" ? (
        loansOnly.length === 0 ? (
          <div data-anim="card">
            <EmptyStateBox
              icon={<Briefcase className="w-5 h-5" />}
              title="Nenhum empréstimo cadastrado"
              description="Cadastre financiamentos de equipamentos, capital de giro ou expansão para simular amortização antecipada e economia de juros."
              actionLabel="Cadastrar empréstimo"
              onAction={() => {
                setKind("loan");
                setModalOpen(true);
              }}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Loan Cards & Amortization Schedule */}
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-3">
                {loansOnly.map((loan) => {
                  const paidPct =
                    loan.borrowed_amount > 0
                      ? Math.min(100, Math.round(((loan.borrowed_amount - loan.balance_left) / loan.borrowed_amount) * 100))
                      : 0;
                  const isSelected = activeLoan?.id === loan.id;
                  return (
                    <button
                      key={loan.id}
                      type="button"
                      data-anim="card"
                      onClick={() => setSelectedLoanId(loan.id)}
                      className={`w-full text-left rounded-[22px] p-5 border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[var(--surface)] border-[var(--ink)] dark:border-[var(--citron)] shadow-[var(--shadow-card)]"
                          : "bg-[var(--surface)] border-[var(--line)] hover:border-[var(--line-2)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[16px] font-bold text-[var(--text)]">{loan.name}</span>
                            <span className="text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-full bg-[var(--well)] text-[var(--muted)]">
                              {loan.rate_pct.toFixed(1).replace(".", ",")}% a.a.
                            </span>
                          </div>
                          <div className="text-[12px] text-[var(--muted)] mt-0.5">
                            {loan.lender} · {loan.description}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[18px] font-extrabold font-mono-num text-[var(--text)]">
                            {formatCurrency(loan.balance_left, cur, 0)}
                          </div>
                          <div className="text-[11px] text-[var(--muted)]">restante</div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mb-1.5">
                          <span>
                            {loan.payments_made} de {loan.total_payments} parcelas pagas ({paidPct}%)
                          </span>
                          <span className="font-mono-num">
                            {formatCurrency(loan.monthly_payment, cur, 2)}/mês · Quitação: {loan.payoff_label}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--well)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--ink)] dark:bg-[var(--citron)] transition-all"
                            style={{ width: `${paidPct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeLoan && nextSchedule.length > 0 && (
                <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-[15px] font-bold text-[var(--text)]">
                        Próximas 6 parcelas — {activeLoan.name}
                      </h3>
                      <p className="text-[12px] text-[var(--muted)]">
                        Decomposição entre amortização de principal e juros
                      </p>
                    </div>
                    <Calendar className="w-4 h-4 text-[var(--muted)]" />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--line)] text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-3">Vencimento</th>
                          <th className="py-2 pr-3 text-right">Parcela</th>
                          <th className="py-2 pr-3 text-right">Principal</th>
                          <th className="py-2 pr-3 text-right">Juros</th>
                          <th className="py-2 text-right">Saldo após</th>
                        </tr>
                      </thead>
                      <tbody>
                        {nextSchedule.map((row) => (
                          <tr key={row.n} data-anim="row" className="border-b border-[var(--line)] last:border-0 text-[13px]">
                            <td className="py-2.5 pr-3 font-mono-num text-[var(--muted)]">{row.n}</td>
                            <td className="py-2.5 pr-3 text-[var(--text)] font-medium">{row.date}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[var(--text)]">
                              {formatCurrency(row.payment, cur, 2)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num text-[var(--good)]">
                              {formatCurrency(row.principal, cur, 2)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num text-[var(--muted)]">
                              {formatCurrency(row.interest, cur, 2)}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-[var(--text)]">
                              {formatCurrency(row.balance, cur, 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Extra Payment Simulator */}
            {activeLoan && sim && (
              <div
                data-anim="card"
                className="lg:col-span-5 rounded-[22px] bg-[var(--ink)] text-[var(--on-ink)] p-6 shadow-[var(--shadow-hero)] flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--citron)]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Simulador de quitação antecipada
                  </div>
                  <h2 className="text-[18px] font-bold mt-1.5 leading-snug">
                    E se você pagasse um valor extra por mês em {activeLoan.name}?
                  </h2>
                  <p className="text-[12px] text-[var(--on-ink-dim)] mt-1">
                    Simulação sobre saldo de {formatCurrency(activeLoan.balance_left, cur, 0)} a{" "}
                    {activeLoan.rate_pct.toFixed(1).replace(".", ",")}% a.a.
                  </p>

                  <div className="mt-6">
                    <div className="flex items-center justify-between text-[13px] mb-2">
                      <span className="text-[var(--on-ink-dim)]">Valor extra mensal</span>
                      <span className="font-mono-num text-[18px] font-extrabold text-[var(--citron)]">
                        +{formatCurrency(extraMonthly, cur, 0)}/mês
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6000}
                      step={250}
                      value={extraMonthly}
                      onChange={(e) => setExtraMonthly(Number(e.target.value))}
                      aria-label="Valor extra mensal para amortização"
                      className="w-full accent-[var(--citron)] cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono-num text-[var(--on-ink-dim)] mt-1">
                      <span>R$ 0</span>
                      <span>R$ 3.000</span>
                      <span>R$ 6.000</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-[16px] bg-white/[0.06] border border-white/10">
                    <div className="text-[11px] text-[var(--on-ink-dim)]">Meses economizados</div>
                    <div className="text-[26px] font-extrabold font-mono-num text-[var(--citron)] mt-1">
                      {sim.monthsSooner} {sim.monthsSooner === 1 ? "mês" : "meses"}
                    </div>
                    <div className="text-[11px] text-[var(--on-ink-dim)] mt-0.5">
                      De {sim.baseMonths} para {sim.newMonths} meses
                    </div>
                  </div>
                  <div className="p-4 rounded-[16px] bg-white/[0.06] border border-white/10">
                    <div className="text-[11px] text-[var(--on-ink-dim)]">Juros poupados</div>
                    <div className="text-[22px] font-extrabold font-mono-num text-white mt-1">
                      {formatCurrency(sim.interestSaved, cur, 0)}
                    </div>
                    <div className="text-[11px] text-[var(--citron)] mt-0.5 inline-flex items-center gap-1">
                      <TrendingDown className="w-3 h-3" /> Redução direta
                    </div>
                  </div>
                </div>

                <div className="text-[12px] text-[var(--on-ink-dim)] border-t border-white/10 pt-3 flex items-center justify-between">
                  <span>Nova parcela total</span>
                  <span className="font-mono-num font-bold text-white">
                    {formatCurrency(activeLoan.monthly_payment + extraMonthly, cur, 2)}/mês
                  </span>
                </div>
              </div>
            )}
          </div>
        )
      ) : creditLines.length === 0 ? (
        <div data-anim="card">
          <EmptyStateBox
            icon={<Briefcase className="w-5 h-5" />}
            title="Nenhuma linha de crédito cadastrada"
            description="Registre limites rotativos pré-aprovados para monitorar liquidez de emergência e custo efetivo de saque."
            actionLabel="Adicionar linha de crédito"
            onAction={() => {
              setKind("credit_line");
              setModalOpen(true);
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {creditLines.map((line) => {
            const avail = Math.max(0, line.credit_limit - line.balance_left);
            const usedPct = line.credit_limit > 0 ? Math.round((line.balance_left / line.credit_limit) * 100) : 0;
            return (
              <div
                key={line.id}
                data-anim="card"
                className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[17px] font-bold text-[var(--text)]">{line.name}</h3>
                    <p className="text-[12px] text-[var(--muted)]">
                      {line.lender} · {line.description}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono-num font-semibold px-2.5 py-1 rounded-full bg-[var(--good-bg)] text-[var(--good)]">
                    {line.rate_pct.toFixed(1).replace(".", ",")}% a.a.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-[14px] bg-[var(--surface-2)]">
                    <div className="text-[11px] text-[var(--muted)]">Disponível para saque</div>
                    <div className="text-[20px] font-extrabold font-mono-num text-[var(--good)] mt-0.5">
                      {formatCurrency(avail, cur, 0)}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-[14px] bg-[var(--surface-2)]">
                    <div className="text-[11px] text-[var(--muted)]">Utilizado</div>
                    <div className="text-[20px] font-extrabold font-mono-num text-[var(--text)] mt-0.5">
                      {formatCurrency(line.balance_left, cur, 0)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[var(--muted)] mb-1">
                    <span>Utilização do limite ({usedPct}%)</span>
                    <span className="font-mono-num">Limite total: {formatCurrency(line.credit_limit, cur, 0)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--well)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--citron)]"
                      style={{ width: `${Math.max(2, usedPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TalvoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Cadastrar contrato de financiamento"
        subtitle="Acompanhe parcelas, saldo devedor e simulações de quitação antecipada"
      >
        <form onSubmit={handleCreateLoan} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(["loan", "credit_line"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`py-2 px-3 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                  kind === k
                    ? "bg-[var(--ink)] text-[var(--citron)] border-transparent dark:bg-[var(--citron)] dark:text-[var(--on-citron)]"
                    : "bg-[var(--surface-2)] text-[var(--muted)] border-[var(--line)]"
                }`}
              >
                {k === "loan" ? "Empréstimo" : "Linha de crédito"}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome do contrato</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Financiamento de equipamentos"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Instituição</label>
              <input
                required
                value={lender}
                onChange={(e) => setLender(e.target.value)}
                placeholder="Ex.: BNDES / Banco"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Taxa anual (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratePct}
                onChange={(e) => setRatePct(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                {kind === "loan" ? "Valor financiado (R$)" : "Limite aprovado (R$)"}
              </label>
              <input
                type="number"
                step="100"
                value={borrowedAmount}
                onChange={(e) => setBorrowedAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
            </div>
            {kind === "loan" && (
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Parcela mensal (R$)</label>
                <input
                  type="number"
                  step="50"
                  value={monthlyPayment}
                  onChange={(e) => setMonthlyPayment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
                />
              </div>
            )}
          </div>
          {kind === "loan" && (
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Total de parcelas</label>
              <input
                type="number"
                min={1}
                value={totalPayments}
                onChange={(e) => setTotalPayments(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
            </div>
          )}
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Descrição</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Garantia, finalidade ou observação"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-full text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--well)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Salvar contrato
            </button>
          </div>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
