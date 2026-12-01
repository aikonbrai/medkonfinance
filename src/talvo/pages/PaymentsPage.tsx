import React, { useMemo, useRef, useState } from "react";
import { Link, useLocation } from "../router-compat";
import {
  Check,
  Download,
  FileText,
  Mail,
  Paperclip,
  Plus,
  Receipt,
  Search,
  Send,
  Users,
} from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, PageStage, SplitHeading, TalvoModal } from "../components/ui/Primitives";
import { openQuickModal } from "../components/layout/AppShell";
import { exportToCsv, formatCompactCurrency, formatCurrency, formatDateShortBR } from "../utils/finance";
import type { BillStatus } from "../types/crm";

export const PaymentsPage: React.FC = () => {
  const crm = useCrm();
  const location = useLocation();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const sub = location.pathname.includes("/invoices")
    ? "invoices"
    : location.pathname.includes("/payees")
      ? "payees"
      : "bills";

  const [billFilter, setBillFilter] = useState<string>("all");
  const [billSearch, setBillSearch] = useState("");
  const [selectedBills, setSelectedBills] = useState<Record<string, boolean>>({});
  const [payeeModalOpen, setPayeeModalOpen] = useState(false);
  const [payeeName, setPayeeName] = useState("");
  const [payeeKind, setPayeeKind] = useState<"vendor" | "customer">("vendor");
  const [payeeCat, setPayeeCat] = useState("Fornecedores");
  const [payeeEmail, setPayeeEmail] = useState("");
  const [payeePhone, setPayeePhone] = useState("");

  const billFileRef = useRef<HTMLInputElement | null>(null);
  const [attachingBillId, setAttachingBillId] = useState<string | null>(null);

  const openBills = snap.bills.filter((b) => b.status !== "paid");
  const billCounts = useMemo(() => {
    const byStatus = (st: BillStatus) => snap.bills.filter((b) => b.status === st);
    return {
      to_review: byStatus("to_review"),
      needs_approval: byStatus("needs_approval"),
      scheduled: byStatus("scheduled"),
      overdue: byStatus("overdue"),
      paid: byStatus("paid"),
    };
  }, [snap.bills]);

  const filteredBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return snap.bills.filter((b) => {
      if (billFilter !== "all" && b.status !== billFilter) return false;
      if (q && !b.vendor_name.toLowerCase().includes(q) && !b.code.toLowerCase().includes(q) && !b.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snap.bills, billFilter, billSearch]);

  const selectedIds = Object.keys(selectedBills).filter((id) => selectedBills[id]);

  const statusLabel: Record<BillStatus, { text: string; tone: string }> = {
    overdue: { text: "Vencida", tone: "text-[var(--bad)] bg-[var(--bad)]/10" },
    needs_approval: { text: "Aprovação", tone: "text-[var(--warn)] bg-[var(--amber)]/15" },
    to_review: { text: "Revisar", tone: "text-[var(--muted)] bg-[var(--surface-2)]" },
    scheduled: { text: "Agendada", tone: "text-[var(--info)] bg-[var(--sky)]/12" },
    paid: { text: "Paga", tone: "text-[var(--good)] bg-[var(--good)]/12" },
  };

  const handleExportBills = () => {
    exportToCsv(
      "talvo-contas-a-pagar.csv",
      ["Código", "Fornecedor", "Descrição", "Categoria", "Vencimento", "Status", "Valor"],
      filteredBills.map((b) => [b.code, b.vendor_name, b.description, b.category, b.due_date, statusLabel[b.status].text, b.amount.toFixed(2)]),
    );
    crm.pushToast({ text: "Relatório de contas a pagar exportado." });
  };

  const openInvCount = snap.invoices.filter((i) => i.status !== "paid").length;

  return (
    <PageStage routeKey={`payments-${sub}`}>
      <input
        ref={billFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && attachingBillId) {
            await crm.uploadMediaAttachment({
              file,
              folder: "bills",
              entityType: "bill",
              entityId: attachingBillId,
            });
          }
          setAttachingBillId(null);
          e.target.value = "";
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--muted)] font-medium">
            Contas a pagar, recebíveis e os parceiros nas duas pontas
          </p>
          <SplitHeading text="Pagamentos" className="mt-0.5" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sub === "bills" && (
            <button
              type="button"
              onClick={handleExportBills}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" /> Exportar
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              sub === "invoices"
                ? openQuickModal("new_invoice")
                : sub === "payees"
                  ? setPayeeModalOpen(true)
                  : openQuickModal("new_bill")
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {sub === "invoices" ? "Nova fatura" : sub === "payees" ? "Novo contato" : "Nova conta"}
          </button>
        </div>
      </div>

      {/* Subnav */}
      <nav aria-label="Subpáginas de pagamentos" className="flex items-center gap-6 border-b border-[var(--line)] overflow-x-auto">
        {[
          { id: "bills", label: "Contas a pagar", to: "/payments/bills", count: billCounts.overdue.length + billCounts.needs_approval.length + billCounts.to_review.length },
          { id: "invoices", label: "Faturas", to: "/payments/invoices", count: openInvCount },
          { id: "payees", label: "Favorecidos", to: "/payments/payees" },
        ].map((t) => (
          <Link
            key={t.id}
            to={t.to}
            className={`pb-3 text-[14px] font-semibold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
              sub === t.id
                ? "border-[var(--text)] text-[var(--text)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && t.count > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono-num font-bold ${
                  sub === t.id ? "bg-[var(--citron)] text-[var(--on-citron)]" : "bg-[var(--surface-2)] text-[var(--muted)]"
                }`}
              >
                {t.count}
              </span>
            )}
          </Link>
        ))}
      </nav>

      {/* BILLS TAB */}
      {sub === "bills" && (
        <div className="space-y-4">
          {/* 4 KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Total a pagar</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(openBills.reduce((s, b) => s + b.amount, 0), cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">{openBills.length} contas abertas</div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Vencendo em 7 dias</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(billCounts.scheduled.slice(0, 2).reduce((s, b) => s + b.amount, 0), cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">{Math.min(2, billCounts.scheduled.length)} agendada(s)</div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Vencidas</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(billCounts.overdue.reduce((s, b) => s + b.amount, 0), cur)}
              </div>
              <div className="text-[12px] font-semibold text-[var(--bad)] mt-1">{billCounts.overdue.length} em atraso</div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Aguardando aprovação</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(billCounts.needs_approval.reduce((s, b) => s + b.amount, 0), cur)}
              </div>
              <div className="text-[12px] font-semibold text-[var(--warn)] mt-1">
                {billCounts.needs_approval.length} conta(s) pendente(s)
              </div>
            </div>
          </div>

          {/* 6 Interactive Status Summary Tiles (Signature Talvo bar) */}
          <div data-anim="card" className="talvo-card p-2 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5">
            {[
              { id: "to_review", label: "Revisar", list: billCounts.to_review, dot: "bg-[var(--slate)]" },
              { id: "needs_approval", label: "Aprovação", list: billCounts.needs_approval, dot: "bg-[var(--amber)]" },
              { id: "scheduled", label: "Agendadas", list: billCounts.scheduled, dot: "bg-[var(--sky)]" },
              { id: "overdue", label: "Vencidas", list: billCounts.overdue, dot: "bg-[var(--bad)]" },
              { id: "paid", label: "Pagas", list: billCounts.paid, dot: "bg-[var(--good)]" },
              { id: "all", label: "Todas as contas", list: snap.bills, dot: "bg-[var(--citron)]" },
            ].map((tile) => {
              const active = billFilter === tile.id;
              const sum = tile.list.reduce((s, b) => s + b.amount, 0);
              return (
                <button
                  key={tile.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBillFilter(tile.id)}
                  className={`p-3 rounded-[16px] text-left transition-all cursor-pointer ${
                    active
                      ? "bg-[var(--ink)] text-white dark:bg-[var(--citron)] dark:text-[var(--on-citron)] shadow-sm"
                      : "hover:bg-[var(--surface-2)] text-[var(--text)]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold opacity-80">
                    <span className={`w-1.5 h-1.5 rounded-full ${tile.dot}`} />
                    <span className="truncate">{tile.label}</span>
                  </div>
                  <div className="text-[22px] font-extrabold font-mono-num mt-1 leading-tight">{tile.list.length}</div>
                  <div className="text-[11.5px] font-mono-num opacity-70 truncate">
                    {tile.id === "all" ? `${openBills.length} abertas` : formatCompactCurrency(sum, cur)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bills Table */}
          <section data-anim="card" className="talvo-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--text)]">Contas</h2>
                <p className="text-[12.5px] text-[var(--muted)] font-mono-num">
                  {filteredBills.length} exibida(s) · {formatCurrency(openBills.reduce((s, b) => s + b.amount, 0), cur, 2)} em aberto
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      for (const id of selectedIds) {
                        await crm.updateBillStatus(id, "paid");
                      }
                      setSelectedBills({});
                    }}
                    className="px-3.5 py-2 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[12.5px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    Pagar {selectedIds.length} selecionada(s)
                  </button>
                )}
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={billSearch}
                    onChange={(e) => setBillSearch(e.target.value)}
                    placeholder="Fornecedor, código ou nota..."
                    className="w-full rounded-full bg-[var(--surface-2)] border border-[var(--line)] pl-9 pr-4 py-1.5 text-[13px] text-[var(--text)] focus:outline-none focus:border-[var(--text)]"
                  />
                </div>
              </div>
            </div>

            {filteredBills.length === 0 ? (
              <EmptyStateBox
                icon={<Receipt className="w-5 h-5" />}
                title="Nenhuma conta a pagar"
                description="Cadastre boletos ou faturas de fornecedores para gerenciar aprovações e vencimentos."
                actionLabel="+ Nova conta a pagar"
                onAction={() => openQuickModal("new_bill")}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[11px] font-bold tracking-wider uppercase text-[var(--faint)]">
                      <th className="py-2.5 pr-2 w-8" />
                      <th className="py-2.5 px-2">Fornecedor</th>
                      <th className="py-2.5 px-2">Código</th>
                      <th className="py-2.5 px-2">Categoria</th>
                      <th className="py-2.5 px-2">Vencimento</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">Valor</th>
                      <th className="py-2.5 pl-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-[13.5px]">
                    {filteredBills.map((bill) => {
                      const st = statusLabel[bill.status];
                      return (
                        <tr key={bill.id} data-anim="row" className="hover:bg-[var(--surface-2)]/70 transition-colors">
                          <td className="py-3 pr-2">
                            {bill.status !== "paid" && (
                              <input
                                type="checkbox"
                                aria-label={`Selecionar ${bill.code}`}
                                checked={Boolean(selectedBills[bill.id])}
                                onChange={(e) =>
                                  setSelectedBills((prev) => ({ ...prev, [bill.id]: e.target.checked }))
                                }
                                className="w-4 h-4 accent-[var(--ink)] rounded cursor-pointer"
                              />
                            )}
                          </td>
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-bold flex items-center justify-center shrink-0">
                                {bill.vendor_initials}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-[var(--text)] truncate">{bill.vendor_name}</div>
                                <div className="text-[12px] text-[var(--muted)] truncate max-w-[240px]">{bill.description}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2 font-mono-num text-[12.5px] text-[var(--muted)] whitespace-nowrap">{bill.code}</td>
                          <td className="py-3 px-2 text-[12.5px] text-[var(--muted)]">{bill.category}</td>
                          <td className="py-3 px-2 font-mono-num text-[12.5px] whitespace-nowrap">
                            <div className={bill.status === "overdue" ? "font-bold text-[var(--bad)]" : "text-[var(--text)]"}>
                              {formatDateShortBR(bill.due_date)}
                            </div>
                            {bill.pay_on && (
                              <div className="text-[11px] text-[var(--faint)]">Pagar {formatDateShortBR(bill.pay_on)}</div>
                            )}
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${st.tone}`}>
                              {st.text}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num font-bold text-[var(--text)] whitespace-nowrap">
                            {formatCurrency(bill.amount, cur, 2)}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                title={bill.attachment_url ? "Documento anexado" : "Anexar boleto/NF"}
                                aria-label={`Anexar documento em ${bill.code}`}
                                onClick={() => {
                                  setAttachingBillId(bill.id);
                                  billFileRef.current?.click();
                                }}
                                className={`p-1.5 rounded-full border cursor-pointer ${
                                  bill.attachment_url
                                    ? "bg-[var(--good)]/12 border-[var(--good)]/30 text-[var(--good)]"
                                    : "bg-[var(--surface-2)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)]"
                                }`}
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                              </button>
                              {bill.status === "needs_approval" && (
                                <button
                                  type="button"
                                  onClick={() => crm.updateBillStatus(bill.id, "scheduled")}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[12px] font-bold cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> Aprovar
                                </button>
                              )}
                              {bill.status !== "paid" && bill.status !== "needs_approval" && (
                                <button
                                  type="button"
                                  onClick={() => crm.updateBillStatus(bill.id, "paid")}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12px] font-semibold text-[var(--text)] hover:border-[var(--text)] cursor-pointer"
                                >
                                  <Send className="w-3 h-3" /> Pagar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* INVOICES TAB */}
      {sub === "invoices" && (
        <section data-anim="card" className="talvo-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Faturas a receber</h2>
              <p className="text-[12.5px] text-[var(--muted)] font-mono-num">
                {openInvCount} em aberto · {formatCurrency(snap.invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.amount, 0), cur, 2)}
              </p>
            </div>
          </div>

          {snap.invoices.length === 0 ? (
            <EmptyStateBox
              icon={<FileText className="w-5 h-5" />}
              title="Nenhuma fatura emitida"
              description="Emita cobranças para seus clientes e acompanhe recebimentos em tempo real."
              actionLabel="+ Nova fatura"
              onAction={() => openQuickModal("new_invoice")}
            />
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {snap.invoices.map((inv) => (
                <div key={inv.id} data-anim="row" className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-bold flex items-center justify-center shrink-0">
                      {inv.customer_initials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-bold text-[var(--text)] truncate">
                        {inv.customer_name} <span className="font-mono-num text-[12px] text-[var(--muted)] ml-1">{inv.code}</span>
                      </div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {inv.description} · venc. {formatDateShortBR(inv.due_date)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-[12px] font-semibold ${
                        inv.status === "paid"
                          ? "text-[var(--good)]"
                          : inv.status === "overdue"
                            ? "text-[var(--bad)]"
                            : "text-[var(--info)]"
                      }`}
                    >
                      {inv.status === "paid" ? "Recebida" : inv.status === "overdue" ? "Vencida" : "Enviada"}
                    </span>
                    <span className="font-mono-num text-[14px] font-bold text-[var(--text)] min-w-[100px] text-right">
                      {formatCurrency(inv.amount, cur, 2)}
                    </span>
                    {inv.status !== "paid" && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => crm.remindInvoice(inv.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12px] font-semibold text-[var(--text)] cursor-pointer"
                        >
                          <Mail className="w-3 h-3" /> Cobrar
                        </button>
                        <button
                          type="button"
                          onClick={() => crm.markInvoicePaid(inv.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[12px] font-bold cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Receber
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PAYEES TAB */}
      {sub === "payees" && (
        <section data-anim="card" className="talvo-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-[var(--text)]">Fornecedores e clientes</h2>
            <span className="text-[12.5px] font-mono-num text-[var(--muted)]">{snap.payees.length} cadastro(s)</span>
          </div>
          {snap.payees.length === 0 ? (
            <EmptyStateBox
              icon={<Users className="w-5 h-5" />}
              title="Nenhum favorecido ou cliente"
              description="Centralize fornecedores e clientes com dados bancários e histórico de volume."
              actionLabel="+ Novo contato"
              onAction={() => setPayeeModalOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {snap.payees.map((p) => (
                <div key={p.id} className="talvo-tile p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[12px] font-bold flex items-center justify-center shrink-0">
                        {p.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[var(--text)] truncate">{p.name}</div>
                        <div className="text-[12px] text-[var(--muted)]">
                          {p.kind === "vendor" ? "Fornecedor" : "Cliente"} · {p.category}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="text-[12px] text-[var(--muted)] truncate">{p.email || "Sem e-mail"}</div>
                  <div className="pt-2 border-t border-[var(--line)] flex items-center justify-between text-[12px]">
                    <span className="text-[var(--muted)]">{p.payment_method}</span>
                    <span className="font-mono-num font-bold text-[var(--text)]">{formatCurrency(p.total_volume, cur)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* New Payee Modal */}
      <TalvoModal open={payeeModalOpen} onClose={() => setPayeeModalOpen(false)} title="Novo fornecedor ou cliente">
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (payeeName.trim().length < 2) return;
            await crm.createPayee({
              name: payeeName.trim(),
              kind: payeeKind,
              category: payeeCat,
              email: payeeEmail.trim(),
              phone: payeePhone.trim(),
              paymentMethod: "PIX / TED",
            });
            setPayeeName("");
            setPayeeEmail("");
            setPayeePhone("");
            setPayeeModalOpen(false);
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {(["vendor", "customer"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPayeeKind(k)}
                className={`py-2 rounded-xl text-[13px] font-bold cursor-pointer ${
                  payeeKind === k
                    ? "bg-[var(--ink)] text-[var(--citron)]"
                    : "bg-[var(--surface-2)] text-[var(--muted)] border border-[var(--line)]"
                }`}
              >
                {k === "vendor" ? "Fornecedor" : "Cliente"}
              </button>
            ))}
          </div>
          <input required value={payeeName} onChange={(e) => setPayeeName(e.target.value)} placeholder="Razão social ou nome" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <input value={payeeCat} onChange={(e) => setPayeeCat(e.target.value)} placeholder="Categoria" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <input type="email" value={payeeEmail} onChange={(e) => setPayeeEmail(e.target.value)} placeholder="financeiro@parceiro.com.br" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <input value={payeePhone} onChange={(e) => setPayeePhone(e.target.value)} placeholder="Telefone" className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]" />
          <button type="submit" className="w-full py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] font-bold text-[14px] cursor-pointer">
            Salvar contato
          </button>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
