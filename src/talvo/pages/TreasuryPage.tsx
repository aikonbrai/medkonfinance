import React, { useMemo, useState } from "react";
import { ArrowLeftRight, Landmark, Plus, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, KpiNumber, PageStage, SplitHeading } from "../components/ui/Primitives";
import { openQuickModal } from "../components/layout/AppShell";
import { formatCompactCurrency, formatCurrency } from "../utils/finance";

export const TreasuryPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const treasuryAccounts = useMemo(
    () => snap.accounts.filter((a) => a.account_type === "treasury"),
    [snap.accounts],
  );
  const operatingAccount = useMemo(
    () => snap.accounts.find((a) => a.account_type === "operating") ?? snap.accounts[0] ?? null,
    [snap.accounts],
  );

  const treasuryTotal = useMemo(
    () => treasuryAccounts.reduce((s, a) => s + a.balance, 0),
    [treasuryAccounts],
  );
  const weightedApy = useMemo(() => {
    if (treasuryTotal <= 0) return 10.85;
    const weighted = treasuryAccounts.reduce((s, a) => s + a.balance * (a.apy || 10.85), 0);
    return weighted / treasuryTotal;
  }, [treasuryAccounts, treasuryTotal]);

  const [extraDeposit, setExtraDeposit] = useState(25000);
  const simulatedTotal = treasuryTotal + extraDeposit;
  const annualYieldCurrent = treasuryTotal * (weightedApy / 100);
  const monthlyYieldCurrent = annualYieldCurrent / 12;
  const annualYieldSim = simulatedTotal * (weightedApy / 100);
  const extraAnnualGain = annualYieldSim - annualYieldCurrent;

  const totalCash = snap.accounts.reduce((s, a) => s + a.balance, 0);
  const treasuryShare = totalCash > 0 ? Math.round((treasuryTotal / totalCash) * 100) : 0;

  return (
    <PageStage routeKey="treasury">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Tesouraria" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Capital de reserva aplicado em liquidez diária com rendimento automático e resgate em D+0.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => openQuickModal("move_money")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Aplicar ou resgatar
          </button>
          <button
            type="button"
            onClick={() => openQuickModal("new_account")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova conta
          </button>
        </div>
      </div>

      {treasuryAccounts.length === 0 ? (
        <div data-anim="card">
          <EmptyStateBox
            icon={<Landmark className="w-5 h-5" />}
            title="Nenhuma conta de tesouraria cadastrada"
            description="Crie uma conta do tipo Tesouraria para acompanhar rendimento de caixa ocioso, liquidez diária e projeção anual de juros."
            actionLabel="Criar conta de tesouraria"
            onAction={() => openQuickModal("new_account")}
          />
        </div>
      ) : (
        <>
          {/* Hero KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div
              data-anim="card"
              className="rounded-[22px] bg-[var(--ink)] text-[var(--on-ink)] p-5 shadow-[var(--shadow-hero)] relative overflow-hidden"
            >
              <div className="text-[12px] text-[var(--on-ink-dim)] font-medium">Saldo em tesouraria</div>
              <div className="text-[30px] font-extrabold font-mono-num tracking-[-0.03em] mt-1.5">
                <KpiNumber value={treasuryTotal} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--citron)] text-[var(--on-citron)]">
                <TrendingUp className="w-3 h-3" />
                {treasuryShare}% do caixa total
              </div>
            </div>

            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Taxa média anual (CDI)</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1.5">
                {weightedApy.toFixed(2).replace(".", ",")}%
              </div>
              <div className="text-[12px] text-[var(--good)] font-semibold mt-2">
                Liquidez D+0 · Títulos públicos e CDB AAA
              </div>
            </div>

            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Rendimento mensal est.</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--good)] mt-1.5">
                +<KpiNumber value={monthlyYieldCurrent} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-2">
                Crédito pro-rata diário na conta
              </div>
            </div>

            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Projeção em 12 meses</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1.5">
                +<KpiNumber value={annualYieldCurrent} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-2">
                Sem alterar a liquidez operacional
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Accounts list */}
            <div
              data-anim="card"
              className="lg:col-span-7 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold text-[var(--text)]">Contas de tesouraria ativas</h2>
                  <p className="text-[12px] text-[var(--muted)]">
                    Distribuição do capital remunerado e custódia bancária
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--good-bg)] text-[var(--good)]">
                  <ShieldCheck className="w-3.5 h-3.5" /> Custódia segregada
                </span>
              </div>

              <div className="space-y-2.5">
                {treasuryAccounts.map((acc) => {
                  const yearly = acc.balance * ((acc.apy || 10.85) / 100);
                  return (
                    <div
                      key={acc.id}
                      data-anim="row"
                      className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center shrink-0">
                          <Landmark className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[var(--text)] truncate">
                            {acc.name} <span className="font-mono-num text-[var(--muted)] font-normal">••{acc.mask}</span>
                          </div>
                          <div className="text-[12px] text-[var(--muted)] truncate">
                            {acc.institution} · {(acc.apy || 10.85).toFixed(2).replace(".", ",")}% a.a.
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="text-right">
                          <div className="text-[16px] font-extrabold font-mono-num text-[var(--text)]">
                            {formatCurrency(acc.balance, cur, 0)}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--good)] font-mono-num">
                            +{formatCompactCurrency(yearly, cur)}/ano
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openQuickModal("move_money")}
                          className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[12px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer whitespace-nowrap"
                        >
                          Mover
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {operatingAccount && (
                <div className="p-4 rounded-[16px] bg-[var(--citron-soft)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text)]">
                      Saldo operacional disponível: {formatCurrency(operatingAccount.balance, cur, 0)}
                    </div>
                    <div className="text-[12px] text-[var(--muted)]">
                      Reserva mínima configurada em {formatCurrency(snap.workspace.buffer_amount, cur, 0)}. O valor excedente pode render na tesouraria.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickModal("move_money")}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Transferir excedente
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Yield Simulator */}
            <div
              data-anim="card"
              className="lg:col-span-5 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--citron-ink)]" />
                  Simulador de alocação
                </div>
                <h2 className="text-[16px] font-bold text-[var(--text)] mt-1">
                  Quanto rende transferir mais para a tesouraria?
                </h2>
                <p className="text-[12px] text-[var(--muted)] mt-1">
                  Arraste o controle para simular uma aplicação adicional a {weightedApy.toFixed(2).replace(".", ",")}% ao ano.
                </p>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-[13px] mb-2">
                    <span className="text-[var(--muted)] font-medium">Aporte simulado</span>
                    <span className="font-mono-num font-bold text-[var(--text)]">
                      +{formatCurrency(extraDeposit, cur, 0)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={250000}
                    step={5000}
                    value={extraDeposit}
                    onChange={(e) => setExtraDeposit(Number(e.target.value))}
                    aria-label="Valor de aporte simulado na tesouraria"
                    className="w-full accent-[var(--ink)] dark:accent-[var(--citron)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono-num text-[var(--faint)] mt-1">
                    <span>R$ 0</span>
                    <span>R$ 125 mil</span>
                    <span>R$ 250 mil</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-[14px] bg-[var(--surface-2)] border border-[var(--line)]">
                  <div className="text-[11px] text-[var(--muted)]">Novo saldo</div>
                  <div className="text-[17px] font-extrabold font-mono-num text-[var(--text)] mt-0.5">
                    {formatCompactCurrency(simulatedTotal, cur)}
                  </div>
                </div>
                <div className="p-3.5 rounded-[14px] bg-[var(--good-bg)] border border-[var(--line)]">
                  <div className="text-[11px] text-[var(--good)] font-semibold">Ganho anual extra</div>
                  <div className="text-[17px] font-extrabold font-mono-num text-[var(--good)] mt-0.5">
                    +{formatCurrency(extraAnnualGain, cur, 0)}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--line)] flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[var(--muted)]">Rendimento anual projetado total</span>
                <span className="font-mono-num font-bold text-[var(--text)]">
                  {formatCurrency(annualYieldSim, cur, 0)}/ano
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </PageStage>
  );
};
