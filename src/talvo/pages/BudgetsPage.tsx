import React, { useMemo, useState } from "react";
import { Link } from "../router-compat";
import { Minus, Plus, Target } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, PageStage, SegmentedControl, SplitHeading, TalvoModal } from "../components/ui/Primitives";
import { DonutRing } from "../components/charts/DataViz";
import { evaluateBudgetPace, formatCurrency } from "../utils/finance";

export const BudgetsPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const [month, setMonth] = useState("Out");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("used");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [newGroup, setNewGroup] = useState("Operação fabril");
  const [newLimit, setNewLimit] = useState("5000");

  const monthFactor = month === "Jul" ? 0.92 : month === "Ago" ? 0.96 : month === "Set" ? 1.0 : 1.0;

  const evaluated = useMemo(() => {
    const adjusted = snap.budgets.map((b) => ({
      ...b,
      spent_amount: Math.round(b.spent_amount * monthFactor),
    }));
    return evaluateBudgetPace(adjusted, 0.63);
  }, [snap.budgets, monthFactor]);

  const filtered = useMemo(() => {
    const list = evaluated.filter((b) => {
      if (statusFilter === "over") return b.status === "over";
      if (statusFilter === "hot") return b.status === "running_hot";
      return true;
    });
    if (sortBy === "az") return [...list].sort((a, b) => a.category.localeCompare(b.category));
    if (sortBy === "biggest") return [...list].sort((a, b) => b.monthly_limit - a.monthly_limit);
    return [...list].sort((a, b) => b.pctUsed - a.pctUsed);
  }, [evaluated, statusFilter, sortBy]);

  const totalBudgeted = evaluated.reduce((s, b) => s + b.monthly_limit, 0);
  const totalSpent = evaluated.reduce((s, b) => s + b.spent_amount, 0);
  const overList = evaluated.filter((b) => b.status === "over");
  const hotList = evaluated.filter((b) => b.status === "running_hot");

  const byGroup = useMemo(() => {
    const map = new Map<string, { spent: number; limit: number }>();
    for (const b of evaluated) {
      const curG = map.get(b.group_name) ?? { spent: 0, limit: 0 };
      curG.spent += b.spent_amount;
      curG.limit += b.monthly_limit;
      map.set(b.group_name, curG);
    }
    const colors = ["var(--amber)", "var(--lavender)", "var(--sky)", "var(--teal)"];
    return Array.from(map.entries()).map(([name, val], idx) => ({
      label: name,
      value: val.spent,
      limit: val.limit,
      color: colors[idx % colors.length],
    }));
  }, [evaluated]);

  return (
    <PageStage routeKey={`budgets-${month}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--muted)] font-medium">
            {snap.workspace.name} · limites mensais acompanhados por ritmo
          </p>
          <SplitHeading text="Orçamentos" className="mt-0.5" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Selecionar mês"
            tone="citron"
            value={month}
            onChange={setMonth}
            options={[
              { id: "Jul", label: "Jul" },
              { id: "Ago", label: "Ago" },
              { id: "Set", label: "Set" },
              { id: "Out", label: "Out" },
            ]}
          />
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Nova categoria
          </button>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div data-anim="card" className="talvo-card p-5">
          <div className="text-[12.5px] font-medium text-[var(--muted)]">Orçado</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            {formatCurrency(totalBudgeted, cur)}
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">{evaluated.length} categorias</div>
        </div>
        <div data-anim="card" className="talvo-card p-5">
          <div className="text-[12.5px] font-medium text-[var(--muted)]">Gasto até agora</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            {formatCurrency(totalSpent, cur)}
          </div>
          <div className="text-[12px] text-[var(--muted)] mt-1">
            {totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0}% do total
          </div>
        </div>
        <div data-anim="card" className="talvo-card p-5">
          <div className="text-[12.5px] font-medium text-[var(--muted)]">Saldo restante</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
            {formatCurrency(Math.max(0, totalBudgeted - totalSpent), cur)}
          </div>
          <div className="text-[12px] font-semibold text-[var(--good)] mt-1">12 dias restantes no mês</div>
        </div>
        <div data-anim="card" className="talvo-card p-5">
          <div className="text-[12.5px] font-medium text-[var(--muted)]">Acima do orçamento</div>
          <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">{overList.length}</div>
          <div className="text-[12px] font-semibold text-[var(--bad)] mt-1">
            {overList.length > 0 ? overList[0].category : "Tudo dentro do teto"}
          </div>
        </div>
      </div>

      {/* Main Split: Pace by category + Donut / Watch list */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section data-anim="card" className="xl:col-span-8 talvo-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Ritmo por categoria</h2>
              <p className="text-[12.5px] text-[var(--muted)]">63% do mês decorrido — o traço vertical indica o ritmo ideal</p>
            </div>
            <Link to="/cashflow/spending" className="text-[12.5px] font-semibold text-[var(--muted)] hover:text-[var(--text)]">
              Ver saídas →
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl
              ariaLabel="Filtrar ritmo"
              tone="ink"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: "all", label: "Todas", count: evaluated.length },
                { id: "over", label: "Acima", count: overList.length },
                { id: "hot", label: "Acelerado", count: hotList.length },
              ]}
            />
            <SegmentedControl
              ariaLabel="Ordenar categorias"
              tone="citron"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { id: "used", label: "Mais usadas" },
                { id: "az", label: "A–Z" },
                { id: "biggest", label: "Maior teto" },
              ]}
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyStateBox
              icon={<Target className="w-5 h-5" />}
              title="Nenhuma categoria de orçamento"
              description="Crie categorias de orçamento mensal para monitorar desvios em tempo real."
              actionLabel="+ Nova categoria"
              onAction={() => setAddModalOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filtered.map((b) => {
                const borderTone =
                  b.status === "over"
                    ? "border-[var(--bad)]/35 bg-[var(--bad)]/[0.04]"
                    : b.status === "running_hot"
                      ? "border-[var(--amber)]/35 bg-[var(--amber)]/[0.04]"
                      : "border-[var(--line)] bg-[var(--surface-2)]";
                const fillColor =
                  b.status === "over"
                    ? "var(--bad)"
                    : b.status === "running_hot"
                      ? "var(--amber)"
                      : "var(--good)";

                return (
                  <div key={b.id} className={`rounded-[16px] p-4 border space-y-2.5 ${borderTone}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[var(--text)] truncate">{b.category}</span>
                      <span
                        className={`text-[11.5px] font-bold shrink-0 ${
                          b.status === "over"
                            ? "text-[var(--bad)]"
                            : b.status === "running_hot"
                              ? "text-[var(--warn)]"
                              : "text-[var(--good)]"
                        }`}
                      >
                        {b.status === "over"
                          ? `Excedeu ${formatCurrency(b.overBy, cur)}`
                          : b.status === "running_hot"
                            ? "Ritmo acelerado"
                            : b.status === "under"
                              ? "Abaixo"
                              : "No ritmo"}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-[22px] font-extrabold font-mono-num ${
                          b.status === "over" ? "text-[var(--bad)]" : "text-[var(--text)]"
                        }`}
                      >
                        {formatCurrency(b.spent_amount, cur)}
                      </span>
                      <span className="text-[12px] text-[var(--muted)]">gastos</span>
                    </div>

                    <div className="relative h-2 rounded-full bg-[var(--well)]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, b.pctUsed)}%`, background: fillColor }}
                      />
                      <span style={{ left: "63%" }} className="absolute -top-1 bottom-[-4px] w-[2px] bg-[var(--text)] rounded-full" />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11.5px] text-[var(--muted)] font-mono-num">
                        {b.pctUsed}% · proj. {formatCurrency(b.projectedSpend, cur)}
                      </span>
                      <div className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] border border-[var(--line)] p-0.5">
                        <button
                          type="button"
                          aria-label={`Reduzir limite de ${b.category} em R$ 500`}
                          onClick={() =>
                            crm.upsertBudget({
                              category: b.category,
                              groupName: b.group_name,
                              monthlyLimit: Math.max(500, b.monthly_limit - 500),
                            })
                          }
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--surface-2)] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-1.5 text-[11.5px] font-mono-num font-bold text-[var(--text)]">
                          {formatCurrency(b.monthly_limit, cur)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Aumentar limite de ${b.category} em R$ 500`}
                          onClick={() =>
                            crm.upsertBudget({
                              category: b.category,
                              groupName: b.group_name,
                              monthlyLimit: b.monthly_limit + 500,
                            })
                          }
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--surface-2)] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Where it went + Watch list */}
        <div className="xl:col-span-4 space-y-4">
          <section data-anim="card" className="talvo-card p-5 space-y-4">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--text)]">Para onde foi</h2>
              <p className="text-[12px] text-[var(--muted)]">Distribuição por grupo de despesa</p>
            </div>
            {byGroup.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)] py-6 text-center">Sem grupos cadastrados.</p>
            ) : (
              <>
                <div className="flex justify-center">
                  <DonutRing
                    segments={byGroup}
                    centerTitle={formatCurrency(totalSpent, cur)}
                    centerSubtitle="gastos"
                  />
                </div>
                <div className="space-y-2.5">
                  {byGroup.map((g) => (
                    <div key={g.label} className="flex items-center justify-between gap-2 text-[13px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: g.color }} />
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--text)] truncate">{g.label}</div>
                          <div className="text-[11px] text-[var(--muted)] font-mono-num">
                            {totalSpent > 0 ? Math.round((g.value / totalSpent) * 100) : 0}% · teto {formatCurrency(g.limit, cur)}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num font-bold text-[var(--text)] shrink-0">
                        {formatCurrency(g.value, cur)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section data-anim="card" className="talvo-card p-5 space-y-3">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--text)]">Lista de atenção</h2>
              <p className="text-[12px] text-[var(--muted)]">Categorias projetadas para passar do teto</p>
            </div>
            {evaluated.filter((b) => b.projectedSpend > b.monthly_limit).length === 0 ? (
              <p className="text-[13px] text-[var(--muted)] py-4 text-center">Nenhuma categoria em risco no momento.</p>
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {evaluated
                  .filter((b) => b.projectedSpend > b.monthly_limit)
                  .slice(0, 6)
                  .map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[var(--text)] truncate">{b.category}</div>
                        <div className="text-[11.5px] text-[var(--muted)] font-mono-num">
                          Proj. {formatCurrency(b.projectedSpend, cur)} · teto {formatCurrency(b.monthly_limit, cur)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          crm.upsertBudget({
                            category: b.category,
                            groupName: b.group_name,
                            monthlyLimit: b.suggestedLimit,
                          })
                        }
                        className="px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[11.5px] font-mono-num font-bold text-[var(--text)] hover:border-[var(--text)] cursor-pointer shrink-0"
                      >
                        → {formatCurrency(b.suggestedLimit, cur)}
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Add Budget Category Modal */}
      <TalvoModal open={addModalOpen} onClose={() => setAddModalOpen(false)} title="Nova categoria de orçamento">
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const lim = Number(newLimit);
            if (newCat.trim().length < 2 || !Number.isFinite(lim) || lim <= 0) return;
            await crm.upsertBudget({
              category: newCat.trim(),
              groupName: newGroup,
              monthlyLimit: lim,
              spentAmount: 0,
            });
            setNewCat("");
            setAddModalOpen(false);
          }}
        >
          <input required value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nome da categoria (ex: Logística)" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <input value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Grupo (ex: Operação)" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <input type="number" min="100" required value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="Limite mensal" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] font-mono-num text-[var(--text)]" />
          <button type="submit" className="w-full py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] font-bold text-[14px] cursor-pointer">
            Salvar categoria
          </button>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
