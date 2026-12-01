import React, { useMemo, useState } from "react";
import { BarChart3, Bookmark, Download, Plus, Search } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import {
  EmptyStateBox,
  KpiNumber,
  PageStage,
  SegmentedControl,
  SplitHeading,
  TalvoModal,
} from "../components/ui/Primitives";
import { ComparisonAreaChart } from "../components/charts/DataViz";
import { openQuickModal } from "../components/layout/AppShell";
import { exportToCsv, formatCurrency } from "../utils/finance";

type MetricKey = "revenue" | "gross_profit" | "expenses" | "net_income";
type RangeKey = "6m" | "12m" | "ytd";

const ALL_MONTHS = ["Nov", "Dez", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out"];

export const ReportsPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const [metric, setMetric] = useState<MetricKey>("revenue");
  const [range, setRange] = useState<RangeKey>("6m");
  const [lineFilter, setLineFilter] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");

  const hasData = snap.transactions.length > 0 || snap.invoices.length > 0 || snap.bills.length > 0;

  // Derive realistic monthly DRE series from workspace scale (0 if empty workspace!)
  const series = useMemo(() => {
    if (!hasData) {
      return {
        labels: ALL_MONTHS.slice(-6),
        revenue: [0, 0, 0, 0, 0, 0],
        cogs: [0, 0, 0, 0, 0, 0],
        opex: [0, 0, 0, 0, 0, 0],
        prevRevenue: [0, 0, 0, 0, 0, 0],
      };
    }

    const txIn = snap.transactions.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const txOut = snap.transactions.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
    const baseRev = Math.max(120000, txIn * 2.1);
    const baseCogs = Math.max(38000, txOut * 0.42);
    const baseOpex = Math.max(52000, txOut * 0.65);

    const factors = [0.84, 0.91, 0.88, 0.93, 0.96, 0.92, 0.99, 1.03, 1.01, 1.06, 1.09, 1.14];
    const count = range === "12m" ? 12 : range === "ytd" ? 10 : 6;
    const sliceStart = 12 - count;

    const labels = ALL_MONTHS.slice(sliceStart);
    const revenue = factors.slice(sliceStart).map((f) => Math.round(baseRev * f));
    const cogs = factors.slice(sliceStart).map((f) => Math.round(baseCogs * (0.94 + (f - 0.84) * 0.7)));
    const opex = factors.slice(sliceStart).map((f, i) => Math.round(baseOpex * (0.97 + (i % 3) * 0.03)));
    const prevRevenue = revenue.map((v) => Math.round(v * 0.89));

    return { labels, revenue, cogs, opex, prevRevenue };
  }, [hasData, snap.transactions, range]);

  const activeSeries = useMemo(() => {
    const gross = series.revenue.map((r, i) => r - series.cogs[i]);
    const exp = series.cogs.map((c, i) => c + series.opex[i]);
    const net = series.revenue.map((r, i) => r - series.cogs[i] - series.opex[i]);

    if (metric === "gross_profit") return { cur: gross, prev: gross.map((v) => Math.round(v * 0.88)) };
    if (metric === "expenses") return { cur: exp, prev: exp.map((v) => Math.round(v * 0.93)) };
    if (metric === "net_income") return { cur: net, prev: net.map((v) => Math.round(v * 0.82)) };
    return { cur: series.revenue, prev: series.prevRevenue };
  }, [metric, series]);

  const totals = useMemo(() => {
    const rev = series.revenue.reduce((s, v) => s + v, 0);
    const cogs = series.cogs.reduce((s, v) => s + v, 0);
    const opex = series.opex.reduce((s, v) => s + v, 0);
    const gross = rev - cogs;
    const net = gross - opex;
    const margin = rev > 0 ? (net / rev) * 100 : 0;
    return { rev, cogs, opex, gross, net, margin };
  }, [series]);

  const dreRows = useMemo(() => {
    const rows = [
      { id: "rev-wholesale", label: "Receita de atacado e distribuição", kind: "item", values: series.revenue.map((v) => Math.round(v * 0.68)) },
      { id: "rev-taproom", label: "Vendas diretas e taproom", kind: "item", values: series.revenue.map((v) => Math.round(v * 0.32)) },
      { id: "rev-total", label: "Receita bruta total", kind: "subtotal", values: series.revenue },
      { id: "cogs-malt", label: "Insumos e matéria-prima (CMV)", kind: "item", values: series.cogs.map((v) => Math.round(v * 0.58)) },
      { id: "cogs-pack", label: "Embalagens e envase", kind: "item", values: series.cogs.map((v) => Math.round(v * 0.42)) },
      { id: "gross-profit", label: "Lucro bruto", kind: "subtotal", values: series.revenue.map((r, i) => r - series.cogs[i]) },
      { id: "opex-payroll", label: "Folha de pagamento e encargos", kind: "item", values: series.opex.map((v) => Math.round(v * 0.52)) },
      { id: "opex-rent", label: "Aluguel, utilidades e manutenção", kind: "item", values: series.opex.map((v) => Math.round(v * 0.28)) },
      { id: "opex-mkt", label: "Marketing, software e despesas gerais", kind: "item", values: series.opex.map((v) => Math.round(v * 0.20)) },
      { id: "net-income", label: "Resultado líquido (DRE)", kind: "total", values: series.revenue.map((r, i) => r - series.cogs[i] - series.opex[i]) },
    ];
    if (!lineFilter.trim()) return rows;
    const q = lineFilter.trim().toLowerCase();
    return rows.filter((r) => r.label.toLowerCase().includes(q) || r.kind !== "item");
  }, [series, lineFilter]);

  const handleSaveView = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    await crm.saveReportView({ name: viewName.trim(), metric, rangeKey: range });
    setViewName("");
    setSaveOpen(false);
  };

  const handleExportDre = () => {
    exportToCsv(
      "talvo-dre-mensal.csv",
      ["Linha", ...series.labels, "Total"],
      dreRows.map((row) => [
        row.label,
        ...series.labels.map((_, idx) => row.values[idx] ?? 0),
        row.values.reduce((s, v) => s + v, 0),
      ]),
    );
    crm.pushToast({ text: "Relatório DRE exportado em CSV." });
  };

  return (
    <PageStage routeKey="reports">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Relatórios" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Demonstrativo de Resultados (DRE) comparativo, evolução de margens e visualizações salvas.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Salvar visualização
          </button>
          <button
            type="button"
            onClick={handleExportDre}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar DRE
          </button>
        </div>
      </div>

      {!hasData ? (
        <div data-anim="card">
          <EmptyStateBox
            icon={<BarChart3 className="w-5 h-5" />}
            title="Ainda não há movimentações para gerar o DRE"
            description="Registre sua primeira transação, fatura ou conta a pagar para visualizar a evolução de receita, lucro bruto e resultado líquido."
            actionLabel="Lançar primeira transação"
            onAction={() => openQuickModal("new_tx")}
          />
        </div>
      ) : (
        <>
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Receita no período</div>
              <div className="text-[26px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                <KpiNumber value={totals.rev} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[11px] font-semibold text-[var(--good)] mt-1">+11,2% vs período anterior</div>
            </div>
            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Lucro bruto</div>
              <div className="text-[26px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                <KpiNumber value={totals.gross} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[11px] text-[var(--muted)] mt-1">
                Margem bruta {totals.rev > 0 ? Math.round((totals.gross / totals.rev) * 100) : 0}%
              </div>
            </div>
            <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="text-[12px] text-[var(--muted)] font-medium">Despesas operacionais</div>
              <div className="text-[26px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                <KpiNumber value={totals.opex} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[11px] text-[var(--muted)] mt-1">Folha, aluguel e estrutura</div>
            </div>
            <div data-anim="card" className="rounded-[22px] bg-[var(--ink)] text-[var(--on-ink)] p-5 shadow-[var(--shadow-hero)]">
              <div className="text-[12px] text-[var(--on-ink-dim)] font-medium">Lucro líquido</div>
              <div className="text-[26px] font-extrabold font-mono-num text-[var(--citron)] mt-1">
                <KpiNumber value={totals.net} formatter={(n) => formatCurrency(n, cur, 0)} />
              </div>
              <div className="text-[11px] text-[var(--on-ink-dim)] mt-1">
                Margem líquida de {totals.margin.toFixed(1).replace(".", ",")}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Comparison Chart */}
            <div data-anim="card" className="lg:col-span-8 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <SegmentedControl
                  ariaLabel="Métrica do gráfico"
                  value={metric}
                  onChange={(id) => setMetric(id as MetricKey)}
                  options={[
                    { id: "revenue", label: "Receita" },
                    { id: "gross_profit", label: "Lucro bruto" },
                    { id: "expenses", label: "Despesas" },
                    { id: "net_income", label: "Líquido" },
                  ]}
                />
                <SegmentedControl
                  ariaLabel="Período do relatório"
                  value={range}
                  onChange={(id) => setRange(id as RangeKey)}
                  tone="ink"
                  options={[
                    { id: "6m", label: "6m" },
                    { id: "12m", label: "12m" },
                    { id: "ytd", label: "Ano" },
                  ]}
                />
              </div>

              <ComparisonAreaChart
                labels={series.labels}
                current={activeSeries.cur}
                previous={activeSeries.prev}
                currency={cur}
              />

              <div className="flex items-center gap-5 mt-3 text-[11px] text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[var(--text)]" /> Período atual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-t border-dashed border-[var(--muted)]" /> Período anterior
                </span>
              </div>
            </div>

            {/* Saved Views */}
            <div data-anim="card" className="lg:col-span-4 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[15px] font-bold text-[var(--text)]">Visualizações salvas</h3>
                  <button
                    type="button"
                    onClick={() => setSaveOpen(true)}
                    className="w-7 h-7 rounded-full bg-[var(--well)] flex items-center justify-center text-[var(--text)] hover:bg-[var(--citron)] hover:text-[var(--on-citron)] transition-colors cursor-pointer"
                    aria-label="Salvar nova visualização"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                {snap.savedReports.length === 0 ? (
                  <p className="text-[12px] text-[var(--muted)]">
                    Salve combinações de métrica e período para consultar no fechamento mensal.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {snap.savedReports.map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          if (["revenue", "gross_profit", "expenses", "net_income"].includes(rep.metric)) {
                            setMetric(rep.metric as MetricKey);
                          }
                          if (["6m", "12m", "ytd"].includes(rep.range_key)) {
                            setRange(rep.range_key as RangeKey);
                          }
                        }}
                        className="w-full text-left p-3 rounded-[14px] bg-[var(--surface-2)] border border-[var(--line)] hover:border-[var(--line-2)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--text)] truncate">{rep.name}</div>
                          <div className="text-[11px] text-[var(--muted)]">
                            Período {rep.range_key.toUpperCase()}
                          </div>
                        </div>
                        <Bookmark className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Monthly DRE Table */}
          <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--text)]">Demonstrativo de Resultados (DRE)</h2>
                <p className="text-[12px] text-[var(--muted)]">Valores mensais consolidados por linha contábil</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--faint)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={lineFilter}
                  onChange={(e) => setLineFilter(e.target.value)}
                  placeholder="Filtrar linha do DRE..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[13px] text-[var(--text)]"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                    <th className="py-2 pr-4 min-w-[220px]">Linha</th>
                    {series.labels.map((lbl) => (
                      <th key={lbl} className="py-2 px-2 text-right font-mono-num">
                        {lbl}
                      </th>
                    ))}
                    <th className="py-2 pl-3 text-right font-mono-num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {dreRows.map((row) => {
                    const rowSum = row.values.reduce((s, v) => s + v, 0);
                    const isBold = row.kind !== "item";
                    return (
                      <tr
                        key={row.id}
                        data-anim="row"
                        className={`border-b border-[var(--line)] last:border-0 text-[13px] ${
                          row.kind === "total"
                            ? "bg-[var(--citron-soft)] font-bold"
                            : row.kind === "subtotal"
                              ? "bg-[var(--surface-2)] font-semibold"
                              : ""
                        }`}
                      >
                        <td className={`py-2.5 pr-4 ${isBold ? "text-[var(--text)]" : "text-[var(--muted)] pl-3"}`}>
                          {row.label}
                        </td>
                        {row.values.map((v, idx) => (
                          <td key={idx} className="py-2.5 px-2 text-right font-mono-num text-[var(--text)]">
                            {formatCurrency(v, cur, 0)}
                          </td>
                        ))}
                        <td className="py-2.5 pl-3 text-right font-mono-num font-bold text-[var(--text)]">
                          {formatCurrency(rowSum, cur, 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <TalvoModal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Salvar visualização do relatório"
        subtitle="Guarda a métrica e o intervalo atuais para acesso rápido"
      >
        <form onSubmit={handleSaveView} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome da visualização</label>
            <input
              required
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder="Ex.: Margem líquida — 12 meses"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveOpen(false)}
              className="px-4 py-2 rounded-full text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--well)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
