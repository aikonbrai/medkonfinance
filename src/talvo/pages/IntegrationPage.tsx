import React, { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { invokeTalvoEdge } from "../services/supabaseClient";
import { PageStage, SplitHeading } from "../components/ui/Primitives";

interface Tx { id: string; external_id: string; order_no: number; event_kind: string; amount_cents: number; tx_date: string; settled_at: string | null; account_label: string; account_id: string | null; status: string; payment_method: string | null; balance_applied: boolean; integration_issue: string | null; created_at: string }
interface Ev { id: string; external_id: string; order_no: number | null; event_kind: string | null; amount_cents: number | null; result: string; detail: string | null; transaction_id: string | null; created_at: string }

const centsToDecimalString = (c: number) => {
  const d = String(Math.abs(c)).padStart(3, "0");
  return `${c < 0 ? "-" : ""}${d.slice(0, -2)}.${d.slice(-2)}`;
};
const brl = (c: number) => `R$ ${centsToDecimalString(c).replace(".", ",")}`;
const ISSUE: Record<string, string> = { account_not_found: "Sem conta definida", account_ambiguous: "Conta ambígua", sale_not_found: "Venda não encontrada", refund_exceeds_sale: "Estorno acima da venda" };
const RESULT: Record<string, string> = { created: "Registrado", duplicate: "Reenvio equivalente", conflict: "Conflito", rejected: "Rejeitado" };

export const IntegrationPage: React.FC = () => {
  const [tx, setTx] = useState<Tx[]>([]);
  const [ev, setEv] = useState<Ev[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState("all");
  const [state, setState] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    invokeTalvoEdge<{ transactions: Tx[]; events: Ev[] }>("talvo-api", { action: "medkon_monitor" }).then((r) => {
      if (r.error || !r.data) setError(r.error ?? "Erro ao carregar.");
      else { setTx(r.data.transactions); setEv(r.data.events); }
    });
  }, []);

  const k = useMemo(() => {
    const sales = tx.filter((t) => t.event_kind === "sale");
    const refunds = tx.filter((t) => t.event_kind === "refund");
    const sum = (a: Tx[]) => a.reduce((s, t) => s + Number(t.amount_cents), 0);
    return {
      gross: sum(sales), refunds: sum(refunds), net: sum(sales) + sum(refunds),
      received: sum(tx.filter((t) => t.balance_applied)),
      toReconcile: sum(tx.filter((t) => !t.balance_applied)),
      pending: tx.filter((t) => t.status === "pending").length,
      noAccount: tx.filter((t) => t.integration_issue).length,
      dup: ev.filter((e) => e.result === "duplicate").length,
      conflicts: ev.filter((e) => e.result === "conflict" || e.result === "rejected").length,
      last: ev[0]?.created_at,
    };
  }, [tx, ev]);

  const rows = tx.filter((t) =>
    (kind === "all" || t.event_kind === kind) &&
    (state === "all" || (state === "received" ? t.balance_applied : state === "open" ? !t.balance_applied : !!t.integration_issue)) &&
    (!from || t.tx_date >= from) && (!to || t.tx_date <= to));

  const exportCsv = () => {
    const head = ["pedido", "id_externo", "tipo", "valor", "data_comercial", "data_recebimento", "conta", "status", "transacao", "resultado"];
    const lines = rows.map((t) => [t.order_no, t.external_id, t.event_kind, centsToDecimalString(t.amount_cents), t.tx_date, t.settled_at?.slice(0, 10) ?? "", t.account_id ? t.account_label : "", t.status, t.id, t.balance_applied ? "recebido" : (ISSUE[t.integration_issue ?? ""] ?? "a conciliar")].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"));
    const blob = new Blob([[head.join(";"), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "conciliacao-medkon.csv"; a.click();
  };

  const card = "rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5";
  const kpis: Array<[string, string]> = [
    ["Faturamento bruto", brl(k.gross)], ["Estornos", brl(k.refunds)], ["Receita líquida", brl(k.net)],
    ["Recebido (no caixa)", brl(k.received)], ["A conciliar / a receber", brl(k.toReconcile)],
    ["Pendentes", String(k.pending)], ["Sem conta definida", String(k.noAccount)],
    ["Reenvios equivalentes", String(k.dup)], ["Conflitos e rejeições", String(k.conflicts)],
    ["Última sincronização", k.last ? new Date(k.last).toLocaleString("pt-BR") : "—"],
  ];
  const sel = "h-9 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text)]";

  return (
    <PageStage routeKey="integration">
      <div>
        <SplitHeading text="Integração MEDKON" />
        <p className="text-[13px] text-[var(--muted)] mt-1">Vendas e estornos recebidos do MEDKON. Só entra no caixa o que tem recebimento confirmado.</p>
      </div>
      {error ? <div className={card}><p className="text-[13px] text-[var(--muted)]">{error}</p></div> : null}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {kpis.map(([l, v]) => (
          <div key={l} data-anim="card" className={card}>
            <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">{l}</p>
            <p className="text-[17px] font-bold text-[var(--text)] mt-1 truncate">{v}</p>
          </div>
        ))}
      </div>
      <div data-anim="card" className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-2 items-center">
          <select aria-label="Tipo de evento" className={sel} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Todos os tipos</option><option value="sale">Vendas</option><option value="refund">Estornos</option>
          </select>
          <select aria-label="Situação" className={sel} value={state} onChange={(e) => setState(e.target.value)}>
            <option value="all">Todas as situações</option><option value="received">Recebido</option><option value="open">A conciliar</option><option value="issue">Sem conta</option>
          </select>
          <input aria-label="De" type="date" className={sel} value={from} onChange={(e) => setFrom(e.target.value)} />
          <input aria-label="Até" type="date" className={sel} value={to} onChange={(e) => setTo(e.target.value)} />
          <button onClick={exportCsv} className="ml-auto h-9 px-3 rounded-xl bg-[var(--text)] text-[var(--surface)] text-[13px] font-semibold inline-flex items-center gap-2"><Download className="w-4 h-4" />Exportar conciliação</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="text-left text-[var(--muted)]"><tr>
              {["Pedido", "ID externo", "Tipo", "Valor", "Data comercial", "Recebimento", "Conta", "Status", "Resultado"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={9} className="py-6 text-center text-[var(--muted)]">Nenhum lançamento do MEDKON ainda.</td></tr> : rows.map((t) => (
                <tr key={t.id} className="border-t border-[var(--line)] text-[var(--text)]">
                  <td className="py-2 pr-3">#{t.order_no}</td>
                  <td className="py-2 pr-3 font-mono text-[12px]">{t.external_id}</td>
                  <td className="py-2 pr-3">{t.event_kind === "refund" ? "Estorno" : "Venda"}</td>
                  <td className="py-2 pr-3">{brl(t.amount_cents)}</td>
                  <td className="py-2 pr-3">{t.tx_date}</td>
                  <td className="py-2 pr-3">{t.settled_at ? new Date(t.settled_at).toLocaleDateString("pt-BR") : "—"}</td>
                  <td className="py-2 pr-3">{t.account_id ? t.account_label : <span className="text-[var(--muted)]">{t.account_label} (não vinculada)</span>}</td>
                  <td className="py-2 pr-3">{t.status === "pending" ? "Pendente" : "Lançado"}</td>
                  <td className="py-2 pr-3">{t.balance_applied ? "No caixa" : (ISSUE[t.integration_issue ?? ""] ?? "A conciliar")}</td>
                </tr>))}
            </tbody>
          </table>
        </div>
      </div>
      <div data-anim="card" className={card}>
        <h2 className="text-[15px] font-bold text-[var(--text)] mb-2">Ocorrências recentes</h2>
        <ul className="space-y-1 text-[13px]">
          {ev.filter((e) => e.result !== "created").slice(0, 30).map((e) => (
            <li key={e.id} className="text-[var(--text)]"><strong>{RESULT[e.result]}</strong> · pedido #{e.order_no} · {e.external_id}{e.detail ? ` · ${ISSUE[e.detail] ?? e.detail}` : ""} · {new Date(e.created_at).toLocaleString("pt-BR")}</li>
          ))}
          {ev.every((e) => e.result === "created") ? <li className="text-[var(--muted)]">Nenhuma ocorrência.</li> : null}
        </ul>
      </div>
    </PageStage>
  );
};
