import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "../router-compat";
import { CheckCircle2, Download, Plus, Users } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import {
  EmptyStateBox,
  KpiNumber,
  PageStage,
  SegmentedControl,
  SplitHeading,
  TalvoModal,
} from "../components/ui/Primitives";
import { exportToCsv, formatCurrency, formatDateShortBR } from "../utils/finance";

export const PayrollPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = location.pathname.includes("/people") ? "people" : "runs";

  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [payType, setPayType] = useState<"salary" | "hourly">("salary");
  const [annualSalary, setAnnualSalary] = useState("96000");
  const [hourlyRate, setHourlyRate] = useState("45");
  const [defaultHours, setDefaultHours] = useState("80");

  // Compute live cycle payroll from people list
  const liveBreakdown = useMemo(() => {
    let gross = 0;
    const rows = snap.payrollPeople.map((p) => {
      const cycleGross = p.pay_type === "salary" ? p.annual_salary / 24 : p.hourly_rate * p.default_hours;
      const taxes = cycleGross * 0.178;
      gross += cycleGross;
      return { person: p, cycleGross, taxes, total: cycleGross + taxes };
    });
    const employerTaxes = gross * 0.178;
    const total = gross + employerTaxes;
    return { rows, gross, employerTaxes, total };
  }, [snap.payrollPeople]);

  const upcomingRun = useMemo(
    () => snap.payrollRuns.find((r) => r.status === "needs_approval") ?? snap.payrollRuns[0] ?? null,
    [snap.payrollRuns],
  );

  const handleAddPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !roleTitle.trim()) return;
    await crm.createPayrollPerson({
      fullName: fullName.trim(),
      roleTitle: roleTitle.trim(),
      payType,
      annualSalary: payType === "salary" ? Math.max(0, Number(annualSalary) || 0) : 0,
      hourlyRate: payType === "hourly" ? Math.max(0, Number(hourlyRate) || 0) : 0,
      defaultHours: payType === "hourly" ? Math.max(0, Number(defaultHours) || 0) : 80,
    });
    setAddPersonOpen(false);
    setFullName("");
    setRoleTitle("");
  };

  const handleExportPayroll = () => {
    exportToCsv(
      "talvo-folha-pagamento.csv",
      ["Colaborador", "Cargo", "Regime", "HorasQuinzena", "BrutoQuinzena", "Encargos", "CustoTotal"],
      liveBreakdown.rows.map((r) => [
        r.person.full_name,
        r.person.role_title,
        r.person.pay_type === "salary" ? "Salário fixo" : "Horista",
        r.person.pay_type === "hourly" ? r.person.default_hours : 80,
        r.cycleGross.toFixed(2),
        r.taxes.toFixed(2),
        r.total.toFixed(2),
      ]),
    );
    crm.pushToast({ text: "Planilha da folha exportada em CSV." });
  };

  return (
    <PageStage routeKey={`payroll-${activeTab}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Folha de pagamento" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Ciclos quinzenais, ajuste de horas de horistas em tempo real e aprovação com um clique.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SegmentedControl
            ariaLabel="Seções da folha de pagamento"
            value={activeTab}
            onChange={(id) => navigate(id === "people" ? "/payroll/people" : "/payroll/runs")}
            options={[
              { id: "runs", label: "Rodadas", count: snap.payrollRuns.length },
              { id: "people", label: "Pessoas", count: snap.payrollPeople.length },
            ]}
          />
          <button
            type="button"
            onClick={handleExportPayroll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => setAddPersonOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar pessoa
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Próxima rodada (estimada)</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            <KpiNumber value={liveBreakdown.total} formatter={(n) => formatCurrency(n, cur, 0)} />
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            Bruto {formatCurrency(liveBreakdown.gross, cur, 0)} + encargos {formatCurrency(liveBreakdown.employerTaxes, cur, 0)}
          </div>
        </div>
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Equipe ativa na folha</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            {snap.payrollPeople.length}
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            {snap.payrollPeople.filter((p) => p.pay_type === "salary").length} fixos ·{" "}
            {snap.payrollPeople.filter((p) => p.pay_type === "hourly").length} horistas
          </div>
        </div>
        <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
          <div className="text-[12px] text-[var(--muted)] font-medium">Custo mensal projetado</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            <KpiNumber value={liveBreakdown.total * 2} formatter={(n) => formatCurrency(n, cur, 0)} />
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            Base de 2 rodadas quinzenais por mês
          </div>
        </div>
      </div>

      {snap.payrollPeople.length === 0 ? (
        <div data-anim="card">
          <EmptyStateBox
            icon={<Users className="w-5 h-5" />}
            title="Nenhum colaborador cadastrado na folha"
            description="Adicione colaboradores fixos ou horistas para calcular encargos automaticamente, ajustar horas e aprovar rodadas."
            actionLabel="Adicionar primeiro colaborador"
            onAction={() => setAddPersonOpen(true)}
          />
        </div>
      ) : activeTab === "runs" ? (
        <div className="space-y-4">
          {upcomingRun && (
            <div
              data-anim="card"
              className="rounded-[22px] bg-[var(--ink)] text-[var(--on-ink)] p-6 shadow-[var(--shadow-hero)] flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--citron)]">
                  {upcomingRun.status === "approved" ? "Folha aprovada" : "Próxima folha pronta para aprovação"}
                </div>
                <h2 className="text-[20px] font-bold mt-1">
                  Período {upcomingRun.period_label} · Pagamento em {formatDateShortBR(upcomingRun.pay_date)}
                </h2>
                <p className="text-[13px] text-[var(--on-ink-dim)] mt-1">
                  {snap.payrollPeople.length} colaboradores · Total recalculado ao vivo:{" "}
                  <span className="font-mono-num font-bold text-white">
                    {formatCurrency(liveBreakdown.total, cur, 2)}
                  </span>
                </p>
              </div>
              <div>
                {upcomingRun.status === "approved" ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 text-[var(--citron)] text-[13px] font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Aprovada para débito
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => crm.approvePayrollRun(upcomingRun.id)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[13px] font-bold hover:opacity-90 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Aprovar folha
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Editable breakdown table */}
          <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
            <div className="mb-3">
              <h3 className="text-[15px] font-bold text-[var(--text)]">Detalhamento da rodada atual</h3>
              <p className="text-[12px] text-[var(--muted)]">
                Edite as horas trabalhadas dos colaboradores horistas para recalcular o total imediatamente.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                    <th className="py-2 pr-3">Colaborador</th>
                    <th className="py-2 pr-3">Regime</th>
                    <th className="py-2 pr-3 text-right">Horas</th>
                    <th className="py-2 pr-3 text-right">Bruto</th>
                    <th className="py-2 pr-3 text-right">Encargos</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {liveBreakdown.rows.map(({ person, cycleGross, taxes, total }) => (
                    <tr key={person.id} data-anim="row" className="border-b border-[var(--line)] last:border-0 text-[13px]">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-[var(--well)] text-[var(--text)] text-[11px] font-bold flex items-center justify-center shrink-0">
                            {person.initials}
                          </span>
                          <div>
                            <div className="font-semibold text-[var(--text)]">{person.full_name}</div>
                            <div className="text-[11px] text-[var(--muted)]">{person.role_title}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-[var(--muted)]">
                        {person.pay_type === "salary"
                          ? `Fixo · ${formatCurrency(person.annual_salary / 12, cur, 0)}/mês`
                          : `Horista · ${formatCurrency(person.hourly_rate, cur, 2)}/h`}
                      </td>
                      <td className="py-3 pr-3 text-right">
                        {person.pay_type === "hourly" ? (
                          <input
                            type="number"
                            min={0}
                            max={160}
                            value={person.default_hours}
                            onChange={(e) => crm.updatePersonHours(person.id, Number(e.target.value) || 0)}
                            aria-label={`Horas de ${person.full_name}`}
                            className="w-20 text-right px-2 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--line-2)] font-mono-num text-[13px] text-[var(--text)]"
                          />
                        ) : (
                          <span className="font-mono-num text-[var(--muted)]">80h</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num text-[var(--text)]">
                        {formatCurrency(cycleGross, cur, 2)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-num text-[var(--muted)]">
                        {formatCurrency(taxes, cur, 2)}
                      </td>
                      <td className="py-3 text-right font-mono-num font-bold text-[var(--text)]">
                        {formatCurrency(total, cur, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historical runs */}
          {snap.payrollRuns.length > 0 && (
            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <h3 className="text-[15px] font-bold text-[var(--text)] mb-3">Histórico de rodadas</h3>
              <div className="space-y-2">
                {snap.payrollRuns.map((run) => (
                  <div
                    key={run.id}
                    className="p-3.5 rounded-[14px] bg-[var(--surface-2)] border border-[var(--line)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-[var(--text)]">{run.period_label}</div>
                      <div className="text-[12px] text-[var(--muted)]">
                        Pagamento em {formatDateShortBR(run.pay_date)} · {run.people_count} colaboradores
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-[14px] font-bold text-[var(--text)]">
                        {formatCurrency(run.total_cash_out, cur, 0)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          run.status === "paid"
                            ? "bg-[var(--good-bg)] text-[var(--good)]"
                            : run.status === "approved"
                              ? "bg-[var(--citron-soft)] text-[var(--text)]"
                              : "bg-[var(--amber-bg)] text-[var(--amber)]"
                        }`}
                      >
                        {run.status === "paid" ? "Paga" : run.status === "approved" ? "Aprovada" : "Pendente"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {snap.payrollPeople.map((p) => (
            <div
              key={p.id}
              data-anim="card"
              className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 flex items-start gap-3.5"
            >
              <div className="w-11 h-11 rounded-2xl bg-[var(--ink)] text-[var(--citron)] font-bold text-[13px] flex items-center justify-center shrink-0">
                {p.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-[var(--text)] truncate">{p.full_name}</div>
                <div className="text-[12px] text-[var(--muted)] truncate">{p.role_title}</div>
                <div className="mt-3 pt-3 border-t border-[var(--line)] flex items-center justify-between text-[12px]">
                  <span className="text-[var(--muted)]">{p.pay_type === "salary" ? "Salário anual" : "Valor/hora"}</span>
                  <span className="font-mono-num font-bold text-[var(--text)]">
                    {p.pay_type === "salary"
                      ? formatCurrency(p.annual_salary, cur, 0)
                      : `${formatCurrency(p.hourly_rate, cur, 2)}/h`}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <TalvoModal
        open={addPersonOpen}
        onClose={() => setAddPersonOpen(false)}
        title="Adicionar colaborador à folha"
        subtitle="Calcule salários, horas trabalhadas e encargos automaticamente"
      >
        <form onSubmit={handleAddPerson} className="space-y-3.5">
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome completo</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex.: Mariana Albuquerque"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Cargo</label>
            <input
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Ex.: Mestre cervejeira"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["salary", "hourly"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPayType(t)}
                className={`py-2 px-3 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                  payType === t
                    ? "bg-[var(--ink)] text-[var(--citron)] border-transparent dark:bg-[var(--citron)] dark:text-[var(--on-citron)]"
                    : "bg-[var(--surface-2)] text-[var(--muted)] border-[var(--line)]"
                }`}
              >
                {t === "salary" ? "Salário fixo" : "Horista"}
              </button>
            ))}
          </div>
          {payType === "salary" ? (
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Remuneração anual (R$)</label>
              <input
                type="number"
                step="1000"
                value={annualSalary}
                onChange={(e) => setAnnualSalary(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Valor por hora (R$)</label>
                <input
                  type="number"
                  step="1"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Horas padrão/quinzena</label>
                <input
                  type="number"
                  value={defaultHours}
                  onChange={(e) => setDefaultHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
                />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddPersonOpen(false)}
              className="px-4 py-2 rounded-full text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--well)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Adicionar
            </button>
          </div>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
