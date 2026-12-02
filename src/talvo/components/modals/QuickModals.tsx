import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "../../router-compat";
import {
  ArrowLeftRight,
  Building2,
  CreditCard,
  FileText,
  Receipt,
  Search,
  Upload,
} from "lucide-react";
import { useCrm } from "../../context/CrmContext";
import { TalvoModal } from "../ui/Primitives";
import type { BankAccount, CardTheme, CurrencyCode } from "../../types/crm";
import { formatCurrency } from "../../utils/finance";

export type QuickModalKind =
  | null
  | "move_money"
  | "new_bill"
  | "new_invoice"
  | "new_tx"
  | "new_card"
  | "new_account"
  | "new_workspace"
  | "upload_media"
  | "command_palette";

export const QuickModals: React.FC<{
  activeModal: QuickModalKind;
  onClose: () => void;
}> = ({ activeModal, onClose }) => {
  const crm = useCrm();
  const navigate = useNavigate();
  const snap = crm.snapshot;
  const cur = snap?.workspace.currency ?? "BRL";

  // Move money
  const [fromAcc, setFromAcc] = useState("");
  const [toAcc, setToAcc] = useState("");
  const [moveAmount, setMoveAmount] = useState("15000");
  const [moveMemo, setMoveMemo] = useState("Reforço de caixa operacional");

  // New bill
  const [billVendor, setBillVendor] = useState("");
  const [billDesc, setBillDesc] = useState("");
  const [billCat, setBillCat] = useState("Fornecedores");
  const [billDue, setBillDue] = useState("2026-11-10");
  const [billAmount, setBillAmount] = useState("");

  // New invoice
  const [invCustomer, setInvCustomer] = useState("");
  const [invDesc, setInvDesc] = useState("");
  const [invDue, setInvDue] = useState("2026-11-15");
  const [invAmount, setInvAmount] = useState("");

  // New transaction
  const [txDesc, setTxDesc] = useState("");
  const [txSub, setTxSub] = useState("");
  const [txCat, setTxCat] = useState("Operacional");
  const [txKind, setTxKind] = useState<"out" | "in">("out");
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState("2026-10-20");

  // New card
  const [cardLabel, setCardLabel] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardType, setCardType] = useState<"virtual" | "physical">("virtual");
  const [cardTheme, setCardTheme] = useState<CardTheme>("ink");
  const [cardLimit, setCardLimit] = useState("5000");
  const [cardDesc, setCardDesc] = useState("");

  // New account
  const [accName, setAccName] = useState("");
  const [accBank, setAccBank] = useState("Banco Itaú Empresas");
  const [accType, setAccType] = useState<BankAccount["account_type"]>("operating");
  const [accBalance, setAccBalance] = useState("");

  // New workspace
  const [wsName, setWsName] = useState("");
  const [wsCnpj, setWsCnpj] = useState("");
  const [wsCurrency, setWsCurrency] = useState<CurrencyCode>("BRL");
  const [formErr, setFormErr] = useState<string | null>(null);

  // Upload media
  const [uploadFolder, setUploadFolder] = useState<"receipts" | "bills" | "logos">("receipts");
  const [uploadTargetId, setUploadTargetId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Command palette
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    setFormErr(null);
    if (activeModal === "move_money" && snap && snap.accounts.length >= 2) {
      setFromAcc(snap.accounts[snap.accounts.length - 1].id);
      setToAcc(snap.accounts[0].id);
    }
    if (activeModal === "command_palette") {
      setCmdQuery("");
    }
  }, [activeModal, snap]);

  const cmdResults = useMemo(() => {
    if (!snap) return [];
    const q = cmdQuery.trim().toLowerCase();
    const pages = [
      { label: "Visão geral", sub: "Painel principal", route: "/overview" },
      { label: "Contas e saldos", sub: "Saldos bancários", route: "/accounts/balances" },
      { label: "Transações", sub: "Livro-razão completo", route: "/accounts/transactions" },
      { label: "Cartões da empresa", sub: "Físicos e virtuais", route: "/accounts/cards" },
      { label: "Previsão de caixa", sub: "Horizonte 30/60/90 dias", route: "/cashflow/forecast" },
      { label: "Contas a pagar", sub: "Aprovações e agenda", route: "/payments/bills" },
      { label: "Faturas a receber", sub: "Cobranças de clientes", route: "/payments/invoices" },
      { label: "Orçamentos", sub: "Ritmo por categoria", route: "/budgets" },
      { label: "Tesouraria", sub: "Liquidez e rendimentos", route: "/treasury" },
      { label: "Financiamentos", sub: "Empréstimos e crédito", route: "/financing/loans" },
      { label: "Folha de pagamento", sub: "Rodadas e equipe", route: "/payroll/runs" },
      { label: "Relatórios e DRE", sub: "Lucros e perdas", route: "/reports" },
      { label: "Fechamento mensal", sub: "Checklist contábil", route: "/close" },
      { label: "Pergunte ao Talvo", sub: "Consulta direta nos livros", route: "/assistant" },
      { label: "Configurações", sub: "Empresa, equipe e dados", route: "/settings" },
    ];
    const items = [
      ...pages.map((p) => ({ ...p, kind: "Página" })),
      ...snap.bills.slice(0, 12).map((b) => ({
        label: `${b.vendor_name} (${b.code})`,
        sub: `${b.description} · ${formatCurrency(b.amount, cur, 2)}`,
        route: "/payments/bills",
        kind: "Conta",
      })),
      ...snap.invoices.slice(0, 10).map((i) => ({
        label: `${i.customer_name} (${i.code})`,
        sub: `${i.description} · ${formatCurrency(i.amount, cur, 2)}`,
        route: "/payments/invoices",
        kind: "Fatura",
      })),
      ...snap.payees.slice(0, 10).map((p) => ({
        label: p.name,
        sub: `${p.kind === "vendor" ? "Fornecedor" : "Cliente"} · ${p.category}`,
        route: "/payments/payees",
        kind: "Contato",
      })),
    ];
    if (!q) return items.slice(0, 10);
    return items
      .filter((it) => it.label.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q))
      .slice(0, 12);
  }, [cmdQuery, snap, cur]);

  if (!activeModal) return null;

  const inputCls =
    "w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:border-[var(--text)]";
  const labelCls = "block text-[12px] font-semibold text-[var(--muted)] mb-1";
  const primaryBtn =
    "w-full py-2.5 px-4 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[14px] font-bold hover:opacity-90 transition-opacity cursor-pointer";

  return (
    <>
      {/* Command Palette */}
      <TalvoModal
        open={activeModal === "command_palette"}
        onClose={onClose}
        title="Busca rápida"
        subtitle="Encontre favorecidos, contas, faturas ou navegue entre módulos"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              type="text"
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Buscar favorecidos, contas, faturas ou páginas..."
              className={`${inputCls} pl-10`}
            />
          </div>
          <div className="divide-y divide-[var(--line)] max-h-[320px] overflow-y-auto">
            {cmdResults.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)] py-6 text-center">Nenhum resultado encontrado.</p>
            ) : (
              cmdResults.map((item, idx) => (
                <button
                  key={`${item.route}-${idx}`}
                  type="button"
                  onClick={() => {
                    navigate(item.route);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 py-2.5 px-2 text-left hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--text)] truncate">{item.label}</div>
                    <div className="text-[12px] text-[var(--muted)] truncate">{item.sub}</div>
                  </div>
                  <span className="text-[11px] font-mono-num text-[var(--faint)] shrink-0">{item.kind}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </TalvoModal>

      {/* Move Money */}
      <TalvoModal
        open={activeModal === "move_money"}
        onClose={onClose}
        title="Mover dinheiro"
        subtitle="Transferência instantânea entre contas do workspace"
      >
        {!snap || snap.accounts.length < 2 ? (
          <div className="space-y-4">
            <p className="text-[13px] text-[var(--muted)]">
              Cadastre ao menos duas contas bancárias para realizar transferências internas.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/accounts/balances");
              }}
              className={primaryBtn}
            >
              Ir para Contas e Saldos
            </button>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const val = Number(moveAmount);
              if (!fromAcc || !toAcc || fromAcc === toAcc || !Number.isFinite(val) || val <= 0) {
                setFormErr("Selecione contas diferentes e informe um valor positivo.");
                return;
              }
              await crm.transferMoney({ fromAccountId: fromAcc, toAccountId: toAcc, amount: val, memo: moveMemo });
              onClose();
            }}
          >
            <div>
              <label className={labelCls}>Conta de origem</label>
              <select value={fromAcc} onChange={(e) => setFromAcc(e.target.value)} className={inputCls}>
                {snap.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ••{a.mask} — {formatCurrency(a.balance, cur)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Conta de destino</label>
              <select value={toAcc} onChange={(e) => setToAcc(e.target.value)} className={inputCls}>
                {snap.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ••{a.mask} — {formatCurrency(a.balance, cur)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Valor ({cur})</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={moveAmount}
                onChange={(e) => setMoveAmount(e.target.value)}
                className={`${inputCls} font-mono-num`}
              />
            </div>
            <div>
              <label className={labelCls}>Descrição</label>
              <input type="text" value={moveMemo} onChange={(e) => setMoveMemo(e.target.value)} className={inputCls} />
            </div>
            {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
            <button type="submit" className={primaryBtn}>
              <span className="inline-flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4" /> Confirmar transferência
              </span>
            </button>
          </form>
        )}
      </TalvoModal>

      {/* New Bill */}
      <TalvoModal
        open={activeModal === "new_bill"}
        onClose={onClose}
        title="Nova conta a pagar"
        subtitle="Contas acima da alçada entram automaticamente em aprovação"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const val = Number(billAmount);
            if (billVendor.trim().length < 2 || !Number.isFinite(val) || val <= 0) {
              setFormErr("Informe fornecedor e valor válido.");
              return;
            }
            await crm.createBill({
              vendorName: billVendor.trim(),
              description: billDesc.trim() || "Fatura de fornecedor",
              category: billCat,
              dueDate: billDue,
              amount: val,
            });
            setBillVendor("");
            setBillDesc("");
            setBillAmount("");
            onClose();
          }}
        >
          <div>
            <label className={labelCls}>Fornecedor</label>
            <input required value={billVendor} onChange={(e) => setBillVendor(e.target.value)} placeholder="Ex: Maltaria Cascata" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Descrição</label>
            <input value={billDesc} onChange={(e) => setBillDesc(e.target.value)} placeholder="Ex: Pedido de insumos outubro" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Categoria</label>
              <input value={billCat} onChange={(e) => setBillCat(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Vencimento</label>
              <input type="date" required value={billDue} onChange={(e) => setBillDue(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Valor ({cur})</label>
            <input type="number" step="0.01" min="0.01" required value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="0,00" className={`${inputCls} font-mono-num`} />
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>
            <span className="inline-flex items-center gap-2"><Receipt className="w-4 h-4" /> Salvar conta a pagar</span>
          </button>
        </form>
      </TalvoModal>

      {/* New Invoice */}
      <TalvoModal
        open={activeModal === "new_invoice"}
        onClose={onClose}
        title="Nova fatura a receber"
        subtitle="Emita uma cobrança para cliente do workspace"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const val = Number(invAmount);
            if (invCustomer.trim().length < 2 || !Number.isFinite(val) || val <= 0) {
              setFormErr("Informe cliente e valor válido.");
              return;
            }
            await crm.createInvoice({
              customerName: invCustomer.trim(),
              description: invDesc.trim() || "Fornecimento comercial",
              dueDate: invDue,
              amount: val,
            });
            setInvCustomer("");
            setInvDesc("");
            setInvAmount("");
            onClose();
          }}
        >
          <div>
            <label className={labelCls}>Cliente</label>
            <input required value={invCustomer} onChange={(e) => setInvCustomer(e.target.value)} placeholder="Ex: Empório Maré Alta" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Descrição dos itens</label>
            <input value={invDesc} onChange={(e) => setInvDesc(e.target.value)} placeholder="Ex: Lote de entrega mensal" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Vencimento</label>
              <input type="date" required value={invDue} onChange={(e) => setInvDue(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Valor ({cur})</label>
              <input type="number" step="0.01" min="0.01" required value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="0,00" className={`${inputCls} font-mono-num`} />
            </div>
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>
            <span className="inline-flex items-center gap-2"><FileText className="w-4 h-4" /> Emitir fatura</span>
          </button>
        </form>
      </TalvoModal>

      {/* New Transaction */}
      <TalvoModal
        open={activeModal === "new_tx"}
        onClose={onClose}
        title="Nova transação"
        subtitle="Registre uma entrada ou saída diretamente no livro-razão"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const val = Number(txAmount);
            if (txDesc.trim().length < 2 || !Number.isFinite(val) || val <= 0) {
              setFormErr("Informe descrição e valor positivo.");
              return;
            }
            await crm.createTransaction({
              description: txDesc.trim(),
              sublabel: txSub.trim() || "Lançamento manual",
              category: txCat,
              amount: txKind === "out" ? -val : val,
              txDate,
            });
            setTxDesc("");
            setTxSub("");
            setTxAmount("");
            onClose();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTxKind("out")}
              className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                txKind === "out"
                  ? "bg-[var(--ink)] text-[var(--citron)] border-transparent"
                  : "bg-[var(--surface-2)] text-[var(--muted)] border-[var(--line)]"
              }`}
            >
              Saída (−)
            </button>
            <button
              type="button"
              onClick={() => setTxKind("in")}
              className={`py-2 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                txKind === "in"
                  ? "bg-[var(--citron)] text-[var(--on-citron)] border-transparent"
                  : "bg-[var(--surface-2)] text-[var(--muted)] border-[var(--line)]"
              }`}
            >
              Entrada (+)
            </button>
          </div>
          <div>
            <label className={labelCls}>Descrição</label>
            <input required value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Ex: Recebimento PIX ou despesa operacional" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Categoria</label>
              <input value={txCat} onChange={(e) => setTxCat(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Data</label>
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Valor ({cur})</label>
            <input type="number" step="0.01" min="0.01" required value={txAmount} onChange={(e) => setTxAmount(e.target.value)} className={`${inputCls} font-mono-num`} />
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>Registrar transação</button>
        </form>
      </TalvoModal>

      {/* New Corporate Card */}
      <TalvoModal
        open={activeModal === "new_card"}
        onClose={onClose}
        title="Emitir cartão corporativo"
        subtitle="Defina limite mensal, tipo e estilo do cartão"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const lim = Number(cardLimit);
            if (cardLabel.trim().length < 2 || cardHolder.trim().length < 2 || !Number.isFinite(lim) || lim <= 0) {
              setFormErr("Preencha rótulo, portador e limite mensal.");
              return;
            }
            await crm.createCard({
              label: cardLabel.trim(),
              holderName: cardHolder.trim(),
              cardType,
              theme: cardTheme,
              monthlyLimit: lim,
              description: cardDesc.trim() || "Despesas corporativas",
            });
            setCardLabel("");
            setCardHolder("");
            setCardDesc("");
            onClose();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Rótulo do cartão</label>
              <input required value={cardLabel} onChange={(e) => setCardLabel(e.target.value)} placeholder="Ex: Comercial" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Portador</label>
              <input required value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} placeholder="Ex: Marina Silva" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Tipo</label>
              <select value={cardType} onChange={(e) => setCardType(e.target.value as "virtual" | "physical")} className={inputCls}>
                <option value="virtual">Virtual</option>
                <option value="physical">Físico</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Limite mensal ({cur})</label>
              <input type="number" min="100" required value={cardLimit} onChange={(e) => setCardLimit(e.target.value)} className={`${inputCls} font-mono-num`} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Cor do cartão</label>
            <div className="flex items-center gap-2 pt-1">
              {(["ink", "citron", "lavender", "sky", "teal", "rose"] as CardTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCardTheme(t)}
                  aria-label={`Cor ${t}`}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                    cardTheme === t ? "border-[var(--text)] scale-110" : "border-transparent"
                  }`}
                  style={{
                    background:
                      t === "ink"
                        ? "var(--ink)"
                        : t === "citron"
                          ? "var(--citron)"
                          : t === "lavender"
                            ? "var(--lavender)"
                            : t === "sky"
                              ? "var(--sky)"
                              : t === "teal"
                                ? "var(--teal)"
                                : "var(--rose)",
                  }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Uso autorizado</label>
            <input value={cardDesc} onChange={(e) => setCardDesc(e.target.value)} placeholder="Ex: Assinaturas, viagens ou insumos" className={inputCls} />
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>
            <span className="inline-flex items-center gap-2"><CreditCard className="w-4 h-4" /> Emitir cartão</span>
          </button>
        </form>
      </TalvoModal>

      {/* New Bank Account */}
      <TalvoModal
        open={activeModal === "new_account"}
        onClose={onClose}
        title="Adicionar conta bancária"
        subtitle="Conecte uma conta operacional, reserva fiscal ou tesouraria"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const bal = Number(accBalance || 0);
            if (accName.trim().length < 2) {
              setFormErr("Informe o nome da conta.");
              return;
            }
            await crm.createAccount({
              name: accName.trim(),
              institution: accBank.trim() || "Banco Principal",
              accountType: accType,
              balance: Number.isFinite(bal) ? bal : 0,
            });
            setAccName("");
            setAccBalance("");
            onClose();
          }}
        >
          <div>
            <label className={labelCls}>Nome da conta</label>
            <input required value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="Ex: Conta Operacional Principal" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Instituição</label>
              <input value={accBank} onChange={(e) => setAccBank(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Tipo</label>
              <select value={accType} onChange={(e) => setAccType(e.target.value as BankAccount["account_type"])} className={inputCls}>
                <option value="operating">Operacional</option>
                <option value="tax_reserve">Reserva fiscal</option>
                <option value="treasury">Tesouraria</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Saldo inicial ({cur})</label>
            <input type="number" step="0.01" value={accBalance} onChange={(e) => setAccBalance(e.target.value)} placeholder="0,00" className={`${inputCls} font-mono-num`} />
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>
            <span className="inline-flex items-center gap-2"><Building2 className="w-4 h-4" /> Adicionar conta</span>
          </button>
        </form>
      </TalvoModal>

      {/* New Clean Workspace */}
      <TalvoModal
        open={activeModal === "new_workspace"}
        onClose={onClose}
        title="Criar nova empresa"
        subtitle="O novo espaço começa zerado, pronto para os dados reais do seu negócio"
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (wsName.trim().length < 2) {
              setFormErr("Informe o nome da empresa.");
              return;
            }
            const err = await crm.createAdditionalWorkspace({
              name: wsName.trim(),
              cnpj: wsCnpj.trim(),
              currency: wsCurrency,
            });
            if (err) {
              setFormErr(err);
              return;
            }
            setWsName("");
            setWsCnpj("");
            onClose();
            navigate("/overview");
          }}
        >
          <div>
            <label className={labelCls}>Nome da empresa / workspace</label>
            <input required value={wsName} onChange={(e) => setWsName(e.target.value)} placeholder="Ex: Studio Norte Ltda." className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>CNPJ (opcional)</label>
              <input value={wsCnpj} onChange={(e) => setWsCnpj(e.target.value)} placeholder="00.000.000/0001-00" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Moeda</label>
              <select value={wsCurrency} onChange={(e) => setWsCurrency(e.target.value as CurrencyCode)} className={inputCls}>
                <option value="BRL">Real — R$</option>
                <option value="USD">Dólar — US$</option>
                <option value="EUR">Euro — €</option>
                <option value="GBP">Libra — £</option>
              </select>
            </div>
          </div>
          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" className={primaryBtn}>Criar empresa</button>
        </form>
      </TalvoModal>

      {/* Upload Media */}
      <TalvoModal
        open={activeModal === "upload_media"}
        onClose={onClose}
        title="Enviar comprovante ou arquivo"
        subtitle="Envie comprovantes, boletos ou logotipos em JPG, PNG, WebP ou PDF (até 5 MB)"
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!uploadFile) {
              setFormErr("Selecione um arquivo para enviar.");
              return;
            }
            setUploading(true);
            try {
              const entityType =
                uploadFolder === "receipts"
                  ? "transaction"
                  : uploadFolder === "bills"
                    ? "bill"
                    : "workspace_logo";
              await crm.uploadMediaAttachment({
                file: uploadFile,
                folder: uploadFolder,
                entityType,
                entityId: uploadTargetId || undefined,
              });
              setUploadFile(null);
              onClose();
            } finally {
              setUploading(false);
            }
          }}
        >
          <div>
            <label className={labelCls}>Tipo de mídia</label>
            <select
              value={uploadFolder}
              onChange={(e) => {
                setUploadFolder(e.target.value as "receipts" | "bills" | "logos");
                setUploadTargetId("");
              }}
              className={inputCls}
            >
              <option value="receipts">Comprovante de transação</option>
              <option value="bills">Documento / boleto de conta a pagar</option>
              <option value="logos">Logotipo da empresa</option>
            </select>
          </div>

          {uploadFolder === "receipts" && snap && snap.transactions.length > 0 && (
            <div>
              <label className={labelCls}>Vincular à transação (opcional)</label>
              <select value={uploadTargetId} onChange={(e) => setUploadTargetId(e.target.value)} className={inputCls}>
                <option value="">Armazenar sem vínculo</option>
                {snap.transactions.slice(0, 12).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.description} — {formatCurrency(t.amount, cur, 2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {uploadFolder === "bills" && snap && snap.bills.length > 0 && (
            <div>
              <label className={labelCls}>Vincular à conta a pagar (opcional)</label>
              <select value={uploadTargetId} onChange={(e) => setUploadTargetId(e.target.value)} className={inputCls}>
                <option value="">Armazenar sem vínculo</option>
                {snap.bills.slice(0, 12).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} · {b.vendor_name} — {formatCurrency(b.amount, cur, 2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls}>Arquivo</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[13px] text-[var(--muted)] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[13px] file:font-semibold file:bg-[var(--ink)] file:text-[var(--citron)] cursor-pointer"
            />
          </div>

          {formErr && <p className="text-[12px] font-semibold text-[var(--bad)]">{formErr}</p>}
          <button type="submit" disabled={uploading} className={primaryBtn}>
            <span className="inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              {uploading ? "Enviando..." : "Enviar arquivo"}
            </span>
          </button>
        </form>
      </TalvoModal>
    </>
  );
};
