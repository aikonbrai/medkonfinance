import React, { useMemo, useRef, useState } from "react";
import { Link, useLocation } from "../router-compat";
import {
  ArrowLeftRight,
  Building2,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Paperclip,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { EmptyStateBox, PageStage, SegmentedControl, SplitHeading } from "../components/ui/Primitives";
import { CorporateCardVisual } from "../components/cards/CardVisual";
import { openQuickModal } from "../components/layout/AppShell";
import { exportToCsv, formatCurrency, formatDateShortBR } from "../utils/finance";

export const AccountsPage: React.FC = () => {
  const crm = useCrm();
  const location = useLocation();
  const snap = crm.snapshot!;
  const cur = snap.workspace.currency;

  const sub = location.pathname.includes("/transactions")
    ? "transactions"
    : location.pathname.includes("/cards")
      ? "cards"
      : location.pathname.includes("/transfers")
        ? "transfers"
        : "balances";

  const [txSearch, setTxSearch] = useState("");
  const [txFilter, setTxFilter] = useState("all");
  const [txAccountFilter, setTxAccountFilter] = useState("all");
  const [cardFilter, setCardFilter] = useState("all");
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const [editingLimitId, setEditingLimitId] = useState<string | null>(null);
  const [limitDraft, setLimitDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingTxId, setUploadingTxId] = useState<string | null>(null);

  const missingReceiptsCount = snap.transactions.filter((t) => t.receipt_status === "missing").length;

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return snap.transactions.filter((t) => {
      if (txFilter === "in" && t.amount <= 0) return false;
      if (txFilter === "out" && t.amount >= 0) return false;
      if (txFilter === "cards" && !t.card_id) return false;
      if (txFilter === "missing" && t.receipt_status !== "missing") return false;
      if (txFilter === "pending" && t.status !== "pending") return false;
      if (txAccountFilter !== "all" && t.account_label !== txAccountFilter) return false;
      if (q && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q) && !t.sublabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [snap.transactions, txSearch, txFilter, txAccountFilter]);

  const filteredCards = useMemo(() => {
    return snap.cards.filter((c) => {
      if (cardFilter === "physical") return c.card_type === "physical";
      if (cardFilter === "virtual") return c.card_type === "virtual";
      if (cardFilter === "frozen") return c.frozen;
      return true;
    });
  }, [snap.cards, cardFilter]);

  const totalCash = snap.accounts.reduce((s, a) => s + a.balance, 0);
  const totalIn = snap.transactions.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalOut = snap.transactions.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);

  const handleExportTx = () => {
    exportToCsv(
      `talvo-transacoes-${snap.workspace.name.toLowerCase().replace(/\s+/g, "-")}.csv`,
      ["Data", "Descrição", "Categoria", "Conta", "Status", "Comprovante", "Valor"],
      filteredTransactions.map((t) => [
        t.tx_date,
        t.description,
        t.category,
        t.account_label,
        t.status === "pending" ? "Pendente" : "Confirmada",
        t.receipt_status === "attached" ? "Anexado" : t.receipt_status === "missing" ? "Faltante" : "Dispensado",
        t.amount.toFixed(2),
      ]),
    );
    crm.pushToast({ text: "CSV de transações exportado." });
  };

  const triggerReceiptUpload = (txId: string) => {
    setUploadingTxId(txId);
    fileInputRef.current?.click();
  };

  const tabs = [
    { id: "balances", label: "Saldos", to: "/accounts/balances" },
    { id: "transactions", label: "Transações", to: "/accounts/transactions", count: missingReceiptsCount },
    { id: "cards", label: "Cartões", to: "/accounts/cards" },
    { id: "transfers", label: "Transferências", to: "/accounts/transfers" },
  ];

  return (
    <PageStage routeKey={`accounts-${sub}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && uploadingTxId) {
            await crm.uploadMediaAttachment({
              file,
              folder: "receipts",
              entityType: "transaction",
              entityId: uploadingTxId,
            });
          }
          setUploadingTxId(null);
          e.target.value = "";
        }}
      />

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--muted)] font-medium">
            {snap.accounts.length} conta(s) · {snap.cards.length} cartão(ões) corporativo(s)
          </p>
          <SplitHeading text="Contas" className="mt-0.5" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sub === "transactions" && (
            <button
              type="button"
              onClick={handleExportTx}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:border-[var(--text)] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" /> Exportar CSV
            </button>
          )}
          {sub === "cards" ? (
            <button
              type="button"
              onClick={() => openQuickModal("new_card")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Emitir cartão
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openQuickModal(snap.accounts.length >= 2 ? "move_money" : "new_account")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" /> Mover dinheiro
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <nav aria-label="Subpáginas de contas" className="flex items-center gap-6 border-b border-[var(--line)] overflow-x-auto">
        {tabs.map((t) => {
          const active = sub === t.id;
          return (
            <Link
              key={t.id}
              to={t.to}
              className={`pb-3 text-[14px] font-semibold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                active
                  ? "border-[var(--text)] text-[var(--text)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && t.count > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[11px] font-mono-num font-bold">
                  {t.count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* TAB 1: BALANCES */}
      {sub === "balances" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Saldo total consolidado</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(totalCash, cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">{snap.accounts.length} contas conectadas</div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Entradas registradas</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--good)] mt-1">
                +{formatCurrency(totalIn, cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">Livro-razão atual</div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Saídas registradas</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                −{formatCurrency(totalOut, cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">Pagamentos e cartões</div>
            </div>
          </div>

          <section data-anim="card" className="talvo-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[var(--text)]">Contas bancárias e reservas</h2>
              <button
                type="button"
                onClick={() => openQuickModal("new_account")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12.5px] font-semibold text-[var(--text)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nova conta
              </button>
            </div>
            {snap.accounts.length === 0 ? (
              <EmptyStateBox
                icon={<Building2 className="w-5 h-5" />}
                title="Nenhuma conta cadastrada"
                description="Adicione sua conta operacional, reserva fiscal ou conta de tesouraria."
                actionLabel="+ Adicionar conta bancária"
                onAction={() => openQuickModal("new_account")}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {snap.accounts.map((acc) => (
                  <div key={acc.id} className="talvo-tile p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[14px] font-bold text-[var(--text)]">{acc.name}</span>
                      <span className="font-mono-num text-[12px] text-[var(--muted)]">••{acc.mask}</span>
                    </div>
                    <div className="text-[24px] font-extrabold font-mono-num text-[var(--text)]">
                      {formatCurrency(acc.balance, cur, 2)}
                    </div>
                    <div className="text-[12px] text-[var(--muted)] flex items-center justify-between">
                      <span>{acc.institution}</span>
                      {acc.apy > 0 && <span className="font-mono-num text-[var(--good)] font-semibold">{acc.apy}% a.a.</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TRANSACTIONS */}
      {sub === "transactions" && (
        <section data-anim="card" className="talvo-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Todas as transações</h2>
              <p className="text-[12.5px] text-[var(--muted)] font-mono-num">
                {snap.transactions.length} lançamentos · entradas {formatCurrency(totalIn, cur)} · saídas {formatCurrency(totalOut, cur)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openQuickModal("new_tx")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[12.5px] font-bold cursor-pointer self-start"
            >
              <Plus className="w-3.5 h-3.5" /> Lançar transação
            </button>
          </div>

          {/* Search + filters */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Buscar favorecido, categoria ou cartão..."
                className="w-full rounded-full bg-[var(--surface-2)] border border-[var(--line)] pl-10 pr-4 py-2 text-[13.5px] text-[var(--text)] focus:outline-none focus:border-[var(--text)]"
              />
            </div>
            <select
              aria-label="Filtrar por conta"
              value={txAccountFilter}
              onChange={(e) => setTxAccountFilter(e.target.value)}
              className="rounded-full bg-[var(--surface-2)] border border-[var(--line)] px-4 py-2 text-[13px] font-semibold text-[var(--text)]"
            >
              <option value="all">Todas as contas</option>
              {Array.from(new Set(snap.transactions.map((t) => t.account_label))).map((lbl) => (
                <option key={lbl} value={lbl}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto pb-1">
            <SegmentedControl
              ariaLabel="Filtrar transações"
              tone="ink"
              value={txFilter}
              onChange={setTxFilter}
              options={[
                { id: "all", label: "Todas", count: snap.transactions.length },
                { id: "in", label: "Entradas", count: snap.transactions.filter((t) => t.amount > 0).length },
                { id: "out", label: "Saídas", count: snap.transactions.filter((t) => t.amount < 0).length },
                { id: "cards", label: "Cartões", count: snap.transactions.filter((t) => Boolean(t.card_id)).length },
                { id: "missing", label: "Sem comprovante", count: missingReceiptsCount },
                { id: "pending", label: "Pendentes", count: snap.transactions.filter((t) => t.status === "pending").length },
              ]}
            />
          </div>

          {filteredTransactions.length === 0 ? (
            <EmptyStateBox
              icon={<SlidersHorizontal className="w-5 h-5" />}
              title="Nenhuma transação encontrada"
              description="Ajuste os filtros ou registre um novo lançamento."
              actionLabel="+ Lançar transação"
              onAction={() => openQuickModal("new_tx")}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] font-bold tracking-wider uppercase text-[var(--faint)]">
                    <th className="py-2.5 pr-3">Data</th>
                    <th className="py-2.5 px-3">Descrição</th>
                    <th className="py-2.5 px-3">Categoria</th>
                    <th className="py-2.5 px-3">Conta</th>
                    <th className="py-2.5 px-3">Comprovante</th>
                    <th className="py-2.5 pl-3 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-[13.5px]">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} data-anim="row" className="hover:bg-[var(--surface-2)]/70 transition-colors">
                      <td className="py-3 pr-3 font-mono-num text-[12.5px] text-[var(--muted)] whitespace-nowrap">
                        {formatDateShortBR(tx.tx_date)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[var(--text)]">{tx.description}</div>
                        <div className="text-[12px] text-[var(--muted)]">{tx.sublabel}</div>
                      </td>
                      <td className="py-3 px-3 text-[13px] text-[var(--text)]">{tx.category}</td>
                      <td className="py-3 px-3 font-mono-num text-[12.5px] text-[var(--muted)] whitespace-nowrap">
                        {tx.account_label}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {tx.status === "pending" && (
                            <span className="text-[11.5px] font-semibold text-[var(--info)]">Pendente</span>
                          )}
                          {tx.receipt_status === "attached" ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--good)]">
                              <FileCheck2 className="w-3.5 h-3.5" /> Anexado
                            </span>
                          ) : tx.receipt_status === "missing" ? (
                            <button
                              type="button"
                              onClick={() => triggerReceiptUpload(tx.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[11.5px] font-semibold text-[var(--text)] hover:border-[var(--text)] cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3" /> Anexar
                            </button>
                          ) : (
                            <span className="text-[var(--faint)]">—</span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 pl-3 text-right font-mono-num font-bold whitespace-nowrap ${
                          tx.amount >= 0 ? "text-[var(--good)]" : "text-[var(--text)]"
                        }`}
                      >
                        {tx.amount >= 0 ? "+" : "−"}
                        {formatCurrency(Math.abs(tx.amount), cur, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CORPORATE CARDS */}
      {sub === "cards" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Gasto em cartões este mês</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(snap.cards.reduce((s, c) => s + c.spent_month, 0), cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">
                {Math.round(
                  (snap.cards.reduce((s, c) => s + c.spent_month, 0) /
                    Math.max(1, snap.cards.reduce((s, c) => s + c.monthly_limit, 0))) *
                    100,
                )}
                % dos limites ativos
              </div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Limites mensais somados</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">
                {formatCurrency(snap.cards.reduce((s, c) => s + c.monthly_limit, 0), cur)}
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-1">
                {snap.cards.filter((c) => !c.frozen).length} ativos · {snap.cards.filter((c) => c.frozen).length} congelado(s)
              </div>
            </div>
            <div data-anim="card" className="talvo-card p-5">
              <div className="text-[12.5px] font-medium text-[var(--muted)]">Comprovantes a cobrar</div>
              <div className="text-[28px] font-extrabold font-mono-num text-[var(--text)] mt-1">{missingReceiptsCount}</div>
              <div className="text-[12px] text-[var(--warn)] font-semibold mt-1">Compras no cartão sem anexo</div>
            </div>
          </div>

          <SegmentedControl
            ariaLabel="Filtrar cartões"
            tone="ink"
            value={cardFilter}
            onChange={setCardFilter}
            options={[
              { id: "all", label: "Todos", count: snap.cards.length },
              { id: "physical", label: "Físicos", count: snap.cards.filter((c) => c.card_type === "physical").length },
              { id: "virtual", label: "Virtuais", count: snap.cards.filter((c) => c.card_type === "virtual").length },
              { id: "frozen", label: "Congelados", count: snap.cards.filter((c) => c.frozen).length },
            ]}
          />

          {filteredCards.length === 0 ? (
            <EmptyStateBox
              icon={<CreditCard className="w-5 h-5" />}
              title="Nenhum cartão encontrado"
              description="Emita um cartão físico ou virtual para sua equipe com controle de limite."
              actionLabel="+ Emitir cartão"
              onAction={() => openQuickModal("new_card")}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredCards.map((card) => {
                const pct = Math.min(100, Math.round((card.spent_month / Math.max(1, card.monthly_limit)) * 100));
                const isEditing = editingLimitId === card.id;
                return (
                  <article key={card.id} data-anim="card" className="talvo-card p-4 space-y-4">
                    <CorporateCardVisual card={card} revealNumber={Boolean(revealedCards[card.id])} />

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-bold text-[var(--text)] flex items-center justify-center shrink-0">
                          {card.holder_initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-[var(--text)] truncate">
                            {card.label} · {card.holder_name.split(" ")[0]}
                          </div>
                          <div className="text-[12px] text-[var(--muted)] truncate">{card.description}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[12px] text-[var(--muted)]">Congelar</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={card.frozen}
                          aria-label={`Congelar cartão ${card.label}`}
                          onClick={() => crm.toggleCardFreeze(card.id)}
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                            card.frozen ? "bg-[var(--bad)]" : "bg-[var(--line-2)]"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              card.frozen ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12.5px] font-mono-num">
                        <span>
                          <strong className="text-[var(--text)]">{formatCurrency(card.spent_month, cur)}</strong>{" "}
                          <span className="text-[var(--muted)]">de {formatCurrency(card.monthly_limit, cur)}</span>
                        </span>
                        <span className="text-[var(--muted)]">
                          {formatCurrency(Math.max(0, card.monthly_limit - card.spent_month), cur)} livre
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            background: card.theme === "lavender" ? "var(--lavender)" : "var(--citron-d)",
                          }}
                        />
                      </div>
                    </div>

                    {isEditing ? (
                      <form
                        className="flex items-center gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const val = Number(limitDraft);
                          if (Number.isFinite(val) && val > 0) {
                            await crm.updateCardLimit(card.id, val);
                          }
                          setEditingLimitId(null);
                        }}
                      >
                        <input
                          type="number"
                          min="100"
                          value={limitDraft}
                          onChange={(e) => setLimitDraft(e.target.value)}
                          className="flex-1 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] px-3 py-1.5 text-[13px] font-mono-num text-[var(--text)]"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-full bg-[var(--ink)] text-[var(--citron)] text-[12px] font-bold cursor-pointer"
                        >
                          Salvar
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLimitId(card.id);
                            setLimitDraft(String(card.monthly_limit));
                          }}
                          className="flex-1 py-1.5 px-3 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-semibold text-[var(--text)] hover:border-[var(--line-2)] cursor-pointer"
                        >
                          Definir limite
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedCards((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                          }
                          className="flex-1 py-1.5 px-3 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[12px] font-semibold text-[var(--text)] hover:border-[var(--line-2)] cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          {revealedCards[card.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {revealedCards[card.id] ? "Ocultar" : "Ver número"}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TRANSFERS */}
      {sub === "transfers" && (
        <section data-anim="card" className="talvo-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-[var(--text)]">Transferências internas</h2>
              <p className="text-[13px] text-[var(--muted)]">Movimentações entre conta operacional, reserva fiscal e tesouraria</p>
            </div>
            <button
              type="button"
              onClick={() => openQuickModal("move_money")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" /> Nova transferência
            </button>
          </div>

          {snap.transactions.filter((t) => t.category === "Transferência").length === 0 ? (
            <EmptyStateBox
              icon={<ArrowLeftRight className="w-5 h-5" />}
              title="Nenhuma transferência registrada"
              description="Use o botão Mover dinheiro para realocar saldo entre contas instantaneamente."
              actionLabel="Mover dinheiro"
              onAction={() => openQuickModal("move_money")}
            />
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {snap.transactions
                .filter((t) => t.category === "Transferência")
                .map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[14px] font-bold text-[var(--text)]">{t.description}</div>
                      <div className="text-[12px] text-[var(--muted)]">
                        {t.sublabel} · {formatDateShortBR(t.tx_date)}
                      </div>
                    </div>
                    <span className="font-mono-num text-[14px] font-bold text-[var(--text)]">
                      {formatCurrency(Math.abs(t.amount), cur, 2)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}
    </PageStage>
  );
};
