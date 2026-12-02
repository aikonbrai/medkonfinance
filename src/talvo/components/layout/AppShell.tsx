import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "../../router-compat";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  HelpCircle,
  Home,
  Landmark,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Receipt,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Upload,
  Users,
  Wallet,
  X,
  RefreshCw,
} from "lucide-react";
import { useCrm } from "../../context/CrmContext";
import { computeCashHorizon, evaluateBudgetPace, formatCompactCurrency, formatCurrency, toInitials } from "../../utils/finance";
import { animateClipPathPill, gsap, isReducedMotion, MOTION_DURATION, MOTION_EASE, q } from "../../motion/config";
import { QuickModals, type QuickModalKind } from "../modals/QuickModals";

interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
  children?: Array<{ label: string; to: string }>;
}

const ROUTE_LABELS: Record<string, string[]> = {
  "/overview": ["Visão geral"],
  "/accounts": ["Contas", "Saldos"],
  "/accounts/balances": ["Contas", "Saldos"],
  "/accounts/transactions": ["Contas", "Transações"],
  "/accounts/cards": ["Contas", "Cartões"],
  "/accounts/transfers": ["Contas", "Transferências"],
  "/cashflow": ["Fluxo de caixa", "Previsão"],
  "/cashflow/forecast": ["Fluxo de caixa", "Previsão"],
  "/cashflow/income": ["Fluxo de caixa", "Entradas"],
  "/cashflow/spending": ["Fluxo de caixa", "Saídas"],
  "/payments": ["Pagamentos", "Contas a pagar"],
  "/payments/bills": ["Pagamentos", "Contas a pagar"],
  "/payments/invoices": ["Pagamentos", "Faturas"],
  "/payments/payees": ["Pagamentos", "Favorecidos"],
  "/budgets": ["Orçamentos"],
  "/treasury": ["Tesouraria"],
  "/financing": ["Financiamentos", "Empréstimos"],
  "/financing/loans": ["Financiamentos", "Empréstimos"],
  "/financing/credit": ["Financiamentos", "Linha de crédito"],
  "/payroll": ["Folha", "Rodadas"],
  "/payroll/runs": ["Folha", "Rodadas"],
  "/payroll/people": ["Folha", "Pessoas"],
  "/reports": ["Relatórios"],
  "/close": ["Fechamento"],
  "/assistant": ["Pergunte ao Talvo"],
  "/settings": ["Configurações"],
  "/support": ["Suporte"],
  "/integration": ["Integração MEDKON"],
};

export const AppShell: React.FC<{
  children: React.ReactNode;
  onOpenModal?: (kind: QuickModalKind) => void;
}> = ({ children }) => {
  const crm = useCrm();
  const location = useLocation();
  const navigate = useNavigate();
  const snap = crm.snapshot;

  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<QuickModalKind>(null);

  const tabbarRef = useRef<HTMLElement | null>(null);
  const tabPillRef = useRef<HTMLSpanElement | null>(null);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);
  const tabMountedRef = useRef(false);

  const pathname = location.pathname || "/overview";

  // Global Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveModal((prev) => (prev === "command_palette" ? null : "command_palette"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Auto-expand sidebar group matching current route
  useEffect(() => {
    if (pathname.startsWith("/accounts")) setExpandedGroup("accounts");
    else if (pathname.startsWith("/cashflow")) setExpandedGroup("cashflow");
    else if (pathname.startsWith("/payments")) setExpandedGroup("payments");
    else if (pathname.startsWith("/financing")) setExpandedGroup("financing");
    else if (pathname.startsWith("/payroll")) setExpandedGroup("payroll");
    setNewMenuOpen(false);
    setNotifOpen(false);
    setAccountMenuOpen(false);
    setMobileMoreOpen(false);
  }, [pathname]);

  // Listen for custom modal events dispatched by pages
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<QuickModalKind>).detail;
      if (detail) setActiveModal(detail);
    };
    window.addEventListener("talvo:open-modal", handler);
    return () => window.removeEventListener("talvo:open-modal", handler);
  }, []);

  // Dynamic live badges computed from current workspace snapshot
  const badges = useMemo(() => {
    if (!snap) {
      return { receipts: 0, payments: 0, budgets: 0, payroll: 0, close: 0, operating: 0, lowest: 0, lowestDate: "", underBuffer: false };
    }
    const receipts = snap.transactions.filter((t) => t.receipt_status === "missing").length;
    const payments = snap.bills.filter((b) => b.status === "overdue" || b.status === "needs_approval" || b.status === "to_review").length;
    const budgets = evaluateBudgetPace(snap.budgets).filter((b) => b.status === "over").length;
    const payroll = snap.payrollRuns.filter((r) => r.status === "needs_approval").length;
    const close = snap.closeTasks.filter((t) => !t.done).length;
    const operating = snap.accounts.find((a) => a.account_type === "operating")?.balance ?? 0;
    const hz = computeCashHorizon(operating, snap.bills, snap.invoices, snap.workspace.buffer_amount, 30);
    return {
      receipts,
      payments,
      budgets,
      payroll,
      close,
      operating,
      lowest: hz.lowestPoint.balance,
      lowestDate: hz.lowestPoint.label,
      underBuffer: hz.lowestPoint.balance < snap.workspace.buffer_amount,
    };
  }, [snap]);

  const notifications = useMemo(() => {
    if (!snap) return [];
    const list: Array<{ id: string; title: string; sub: string; to: string }> = [];
    const overdueBills = snap.bills.filter((b) => b.status === "overdue");
    if (overdueBills.length > 0) {
      list.push({
        id: "n-ob",
        title: `${overdueBills.length} conta(s) vencida(s)`,
        sub: `${overdueBills[0].vendor_name} aguarda pagamento`,
        to: "/payments/bills",
      });
    }
    const overdueInv = snap.invoices.filter((i) => i.status === "overdue");
    if (overdueInv.length > 0) {
      list.push({
        id: "n-oi",
        title: `${overdueInv.length} fatura(s) em atraso`,
        sub: `Envie lembrete para ${overdueInv[0].customer_name}`,
        to: "/payments/invoices",
      });
    }
    if (badges.receipts > 0) {
      list.push({
        id: "n-rec",
        title: `${badges.receipts} comprovante(s) pendente(s)`,
        sub: "Anexe notas fiscais em Transações",
        to: "/accounts/transactions",
      });
    }
    if (badges.payroll > 0) {
      list.push({
        id: "n-pay",
        title: "Folha aguardando aprovação",
        sub: "Revise os valores antes do fechamento",
        to: "/payroll/runs",
      });
    }
    return list;
  }, [snap, badges]);

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: "FINANCEIRO",
      items: [
        { id: "overview", label: "Visão geral", to: "/overview", icon: <Home className="w-[16px] h-[16px]" /> },
        {
          id: "accounts",
          label: "Contas",
          to: "/accounts/balances",
          icon: <Landmark className="w-[16px] h-[16px]" />,
          badge: badges.receipts,
          children: [
            { label: "Saldos", to: "/accounts/balances" },
            { label: "Transações", to: "/accounts/transactions" },
            { label: "Cartões", to: "/accounts/cards" },
            { label: "Transferências", to: "/accounts/transfers" },
          ],
        },
        {
          id: "cashflow",
          label: "Fluxo de caixa",
          to: "/cashflow/forecast",
          icon: <TrendingUp className="w-[16px] h-[16px]" />,
          children: [
            { label: "Previsão", to: "/cashflow/forecast" },
            { label: "Entradas", to: "/cashflow/income" },
            { label: "Saídas", to: "/cashflow/spending" },
          ],
        },
        {
          id: "payments",
          label: "Pagamentos",
          to: "/payments/bills",
          icon: <Receipt className="w-[16px] h-[16px]" />,
          badge: badges.payments,
          children: [
            { label: "Contas a pagar", to: "/payments/bills" },
            { label: "Faturas", to: "/payments/invoices" },
            { label: "Favorecidos", to: "/payments/payees" },
          ],
        },
        { id: "budgets", label: "Orçamentos", to: "/budgets", icon: <Target className="w-[16px] h-[16px]" />, badge: badges.budgets },
      ],
    },
    {
      title: "NEGÓCIO",
      items: [
        { id: "treasury", label: "Tesouraria", to: "/treasury", icon: <Wallet className="w-[16px] h-[16px]" /> },
        {
          id: "financing",
          label: "Financiamentos",
          to: "/financing/loans",
          icon: <Briefcase className="w-[16px] h-[16px]" />,
          children: [
            { label: "Empréstimos", to: "/financing/loans" },
            { label: "Linha de crédito", to: "/financing/credit" },
          ],
        },
        {
          id: "payroll",
          label: "Folha",
          to: "/payroll/runs",
          icon: <Users className="w-[16px] h-[16px]" />,
          badge: badges.payroll,
          children: [
            { label: "Rodadas", to: "/payroll/runs" },
            { label: "Pessoas", to: "/payroll/people" },
          ],
        },
        { id: "reports", label: "Relatórios", to: "/reports", icon: <BarChart3 className="w-[16px] h-[16px]" /> },
        { id: "close", label: "Fechamento", to: "/close", icon: <ListChecks className="w-[16px] h-[16px]" />, badge: badges.close },
      ],
    },
    {
      title: "WORKSPACE",
      items: [
        { id: "assistant", label: "Pergunte ao Talvo", to: "/assistant", icon: <Sparkles className="w-[16px] h-[16px]" /> },
        { id: "integration", label: "Integração MEDKON", to: "/integration", icon: <RefreshCw className="w-[16px] h-[16px]" /> },
        { id: "settings", label: "Configurações", to: "/settings", icon: <Settings className="w-[16px] h-[16px]" /> },
        { id: "support", label: "Suporte", to: "/support", icon: <HelpCircle className="w-[16px] h-[16px]" /> },
      ],
    },
  ];

  const isNavActive = (item: NavItem) => {
    if (item.id === "overview") return pathname === "/" || pathname === "/overview";
    return pathname.startsWith(`/${item.id}`);
  };

  // Mobile bottom tabbar active key
  const mobileActiveKey = pathname.startsWith("/accounts")
    ? "accounts"
    : pathname.startsWith("/payments")
      ? "payments"
      : pathname.startsWith("/cashflow")
        ? "cashflow"
        : pathname === "/" || pathname === "/overview"
          ? "overview"
          : "more";

  useLayoutEffect(() => {
    const bar = tabbarRef.current;
    const pill = tabPillRef.current;
    if (!bar || !pill) return;
    const syncPill = (instant: boolean) => {
      if (bar.offsetWidth <= 0) return;
      const target = bar.querySelector<HTMLElement>(`[data-tab-key="${mobileActiveKey}"]`);
      animateClipPathPill(bar, pill, target, 999, instant);
    };
    syncPill(!tabMountedRef.current);
    tabMountedRef.current = true;
    const ro = new ResizeObserver(() => syncPill(true));
    ro.observe(bar);
    return () => ro.disconnect();
  }, [mobileActiveKey]);

  useLayoutEffect(() => {
    if (!mobileMoreOpen || !mobileSheetRef.current || isReducedMotion()) return;
    gsap.fromTo(
      mobileSheetRef.current,
      { yPercent: 100 },
      { yPercent: 0, duration: q(MOTION_DURATION.drawerOpen), ease: MOTION_EASE.archOut, clearProps: "transform" },
    );
  }, [mobileMoreOpen]);

  const crumbs = ROUTE_LABELS[pathname] ?? ["Visão geral"];
  const cur = snap?.workspace.currency ?? "BRL";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* DESKTOP FLOATING DARK INK SIDEBAR */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex flex-col w-[252px] shrink-0 fixed left-3 top-3 bottom-3 talvo-sidebar z-30 overflow-hidden"
      >
        {/* Brand lockup */}
        <Link
          to="/overview"
          className="flex items-center gap-3 px-4 pt-4 pb-3 hover:opacity-95 transition-opacity"
        >
          <div className="w-9 h-9 rounded-[11px] bg-[var(--citron)] text-[var(--on-citron)] flex items-center justify-center shrink-0 shadow-sm">
            {snap?.workspace.logo_url ? (
              <img
                src={snap.workspace.logo_url}
                alt={snap.workspace.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-[11px]"
              />
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4">
                <circle cx="12" cy="12" r="7.5" />
                <path d="M8.5 14.5L15.5 9.5" strokeLinecap="round" />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[16px] font-extrabold tracking-[-0.02em] text-white leading-tight">
              Talvo
            </div>
            <div className="text-[11px] text-[var(--ink-dim)] truncate">
              {snap?.workspace.name ?? "Meu Workspace"}
            </div>
          </div>
        </Link>

        {/* Scrollable nav groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <div className="px-3 mb-1.5 text-[10px] font-bold tracking-[0.11em] text-white/35">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(item);
                  const hasChildren = Boolean(item.children?.length);
                  const isOpen = expandedGroup === item.id;

                  return (
                    <div key={item.id}>
                      <div className="flex items-center">
                        <Link
                          to={item.to}
                          onClick={() => {
                            if (hasChildren) setExpandedGroup(item.id);
                          }}
                          className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] text-[13.5px] font-semibold transition-all whitespace-nowrap ${
                            active
                              ? "bg-[var(--citron)] text-[var(--on-citron)] shadow-sm"
                              : "text-white/75 hover:text-white hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="shrink-0">{item.icon}</span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {item.badge !== undefined && item.badge > 0 && (
                              <span
                                className={`inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-[11px] font-mono-num font-bold ${
                                  active
                                    ? "bg-[var(--ink)] text-[var(--citron)]"
                                    : "bg-white/12 text-white/85"
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                            {hasChildren && (
                              <button
                                type="button"
                                aria-label={`Expandir ${item.label}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setExpandedGroup(isOpen ? null : item.id);
                                }}
                                className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                              >
                                {isOpen ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                                )}
                              </button>
                            )}
                          </span>
                        </Link>
                      </div>

                      {hasChildren && isOpen && (
                        <div className="ml-5 mt-1 pl-3 border-l border-white/12 space-y-0.5">
                          {item.children!.map((sub) => {
                            const subActive = pathname === sub.to;
                            return (
                              <Link
                                key={sub.to}
                                to={sub.to}
                                className={`block px-2.5 py-1.5 rounded-[9px] text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                                  subActive
                                    ? "bg-white/10 text-white font-semibold"
                                    : "text-white/55 hover:text-white hover:bg-white/[0.05]"
                                }`}
                              >
                                {sub.label}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Mini Operating Sparkline + Account Switcher */}
        <div className="p-2.5 pt-2 border-t border-white/8 space-y-2">
          <Link
            to="/cashflow/forecast"
            className="block p-3 rounded-[14px] bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.06] transition-colors"
          >
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-white/60 font-medium">Operacional</span>
              <span className="font-mono-num font-bold text-white">
                {formatCurrency(badges.operating, cur)}
              </span>
            </div>
            <svg viewBox="0 0 180 26" className="w-full h-6 my-1">
              <path
                d="M2 10 L28 9 L52 12 L74 11 L92 22 L116 14 L142 15 L164 11 L178 13"
                fill="none"
                stroke="var(--citron)"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div
              className={`text-[11px] font-medium truncate ${
                badges.underBuffer ? "text-[#ff8577]" : "text-white/60"
              }`}
            >
              {badges.operating === 0
                ? "Adicione uma conta bancária"
                : badges.underBuffer
                  ? `Cai para ${formatCompactCurrency(badges.lowest, cur)} · ${badges.lowestDate}`
                  : `Acima da reserva nos próximos 30d`}
            </div>
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((o) => !o)}
              aria-label="Menu da conta e workspace"
              className="w-full flex items-center justify-between gap-2.5 p-2 rounded-[12px] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#dcd8ff] text-[#2a2265] text-[12px] font-bold flex items-center justify-center shrink-0">
                  {toInitials(crm.userName)}
                </span>
                <div className="min-w-0 text-left">
                  <div className="text-[13px] font-semibold text-white truncate">{crm.userName}</div>
                  <div className="text-[11px] text-white/55 truncate">
                    {crm.mode === "demo" ? `${crm.userRoleTitle} · Demo` : crm.userRoleTitle}
                  </div>
                </div>
              </div>
              <span className="text-white/50 text-xs">•••</span>
            </button>

            {accountMenuOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-2 rounded-[16px] bg-[var(--ink-2)] border border-white/12 shadow-2xl p-2 space-y-1 z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-white/40 uppercase">
                  Workspaces
                </div>
                {crm.workspaces.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      crm.switchWorkspace(w.id);
                      setAccountMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] text-left cursor-pointer ${
                      snap?.workspace.id === w.id
                        ? "bg-[var(--citron)] text-[var(--on-citron)] font-bold"
                        : "text-white/80 hover:bg-white/10"
                    }`}
                  >
                    <span className="truncate">{w.workspace.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setActiveModal("new_workspace");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] text-[var(--citron)] hover:bg-white/10 cursor-pointer font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Criar workspace limpo
                </button>
                <div className="h-[1px] bg-white/10 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    crm.signOut();
                    navigate("/login");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] text-[#ff8577] hover:bg-white/10 cursor-pointer font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" /> {crm.mode === "demo" ? "Sair da demonstração" : "Sair da conta"}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 lg:pl-[276px] min-w-0 flex flex-col min-h-screen">
        {/* TOP BAR */}
        <header className="sticky top-0 z-20 px-4 sm:px-6 lg:px-7 py-3 bg-[var(--bg)]/85 backdrop-blur-md flex items-center justify-between gap-3">
          {/* Breadcrumbs (Desktop) / Compact Brand (Mobile) */}
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/overview"
              className="lg:hidden w-8 h-8 rounded-[10px] bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center shrink-0"
              aria-label="Talvo início"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="7.5" />
                <path d="M8.5 14.5L15.5 9.5" strokeLinecap="round" />
              </svg>
            </Link>
            <nav aria-label="Caminho" className="flex items-center gap-1.5 text-[13px] min-w-0 truncate">
              <span className="hidden sm:inline text-[var(--muted)] font-medium truncate max-w-[200px]">
                {snap?.workspace.name ?? "Talvo"}
              </span>
              {crumbs.map((c, idx) => (
                <React.Fragment key={c}>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-[var(--faint)] shrink-0 ${idx === 0 ? "hidden sm:inline" : ""}`}
                  />
                  <span
                    className={`truncate ${
                      idx === crumbs.length - 1 ? "font-bold text-[var(--text)]" : "hidden sm:inline text-[var(--muted)] font-medium"
                    }`}
                  >
                    {c}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Search Cmd+K */}
            <button
              type="button"
              onClick={() => setActiveModal("command_palette")}
              aria-label="Buscar (⌘K)"
              className="hidden md:flex items-center justify-between gap-4 w-[240px] xl:w-[290px] px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[13px] text-[var(--muted)] hover:border-[var(--line-2)] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-[var(--faint)] shrink-0" />
                <span className="truncate">Buscar favorecidos, contas, faturas…</span>
              </span>
              <kbd className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--faint)]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("command_palette")}
              aria-label="Buscar"
              className="md:hidden w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center text-[var(--text)] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Ask Talvo */}
            <Link
              to="/assistant"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[13px] font-semibold text-[var(--text)] hover:border-[var(--line-2)] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--citron-d)]" />
              Perguntar
            </Link>

            {/* Theme toggle with Circular View Transition */}
            <button
              type="button"
              onClick={(e) => crm.toggleTheme(e.currentTarget)}
              aria-label={crm.theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
              className="w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center text-[var(--text)] hover:border-[var(--line-2)] transition-colors cursor-pointer shrink-0"
            >
              {crm.theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setNewMenuOpen(false);
                }}
                aria-label={`Notificações (${notifications.length})`}
                className="relative w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center text-[var(--text)] hover:border-[var(--line-2)] transition-colors cursor-pointer shrink-0"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--bad)]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-[18px] bg-[var(--surface)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-3 z-40">
                  <div className="flex items-center justify-between px-2 pb-2 border-b border-[var(--line)]">
                    <span className="text-[13px] font-bold text-[var(--text)]">Alertas do workspace</span>
                    <span className="text-[11px] font-mono-num text-[var(--muted)]">{notifications.length}</span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {notifications.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--muted)] py-4 text-center">Tudo em dia por aqui.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.to);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                        >
                          <div className="text-[13px] font-semibold text-[var(--text)]">{n.title}</div>
                          <div className="text-[12px] text-[var(--muted)]">{n.sub}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* + Novo Primary CTA */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNewMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Novo</span>
              </button>

              {newMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-[18px] bg-[var(--surface)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-2 z-40 space-y-0.5">
                  {[
                    { id: "new_bill" as const, label: "Nova conta a pagar", icon: <Receipt className="w-4 h-4" /> },
                    { id: "new_invoice" as const, label: "Nova fatura a receber", icon: <FileText className="w-4 h-4" /> },
                    { id: "move_money" as const, label: "Mover dinheiro", icon: <ArrowLeftRight className="w-4 h-4" /> },
                    { id: "new_tx" as const, label: "Lançar transação", icon: <TrendingUp className="w-4 h-4" /> },
                    { id: "new_card" as const, label: "Emitir cartão", icon: <CreditCard className="w-4 h-4" /> },
                    { id: "new_account" as const, label: "Adicionar conta bancária", icon: <Building2 className="w-4 h-4" /> },
                    { id: "upload_media" as const, label: "Enviar comprovante / mídia", icon: <Upload className="w-4 h-4" /> },
                  ].map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        setNewMenuOpen(false);
                        setActiveModal(act.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer text-left"
                    >
                      <span className="text-[var(--muted)]">{act.icon}</span>
                      <span>{act.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main id="main" className="flex-1 px-4 sm:px-6 lg:px-7 pb-24 lg:pb-10 pt-1 max-w-[1380px] w-full">
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM FLOATING NAVBAR (GSAP Liquid Pill Pattern) */}
      <nav
        ref={tabbarRef}
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 h-[58px] rounded-full bg-[var(--ink)]/95 backdrop-blur-md border border-white/12 shadow-2xl px-1.5 flex items-center justify-between"
      >
        <span
          ref={tabPillRef}
          aria-hidden="true"
          style={{ clipPath: "inset(0 100% 0 0 round 999px)" }}
          className="pointer-events-none absolute inset-0 bg-[var(--citron)]"
        />
        {[
          { key: "overview", label: "Início", to: "/overview", icon: <Home className="w-4 h-4" /> },
          { key: "accounts", label: "Contas", to: "/accounts/balances", icon: <Landmark className="w-4 h-4" /> },
          { key: "payments", label: "Pagar", to: "/payments/bills", icon: <Receipt className="w-4 h-4" /> },
          { key: "cashflow", label: "Fluxo", to: "/cashflow/forecast", icon: <TrendingUp className="w-4 h-4" /> },
        ].map((tab) => {
          const active = mobileActiveKey === tab.key;
          return (
            <Link
              key={tab.key}
              to={tab.to}
              data-tab-key={tab.key}
              className={`relative z-10 flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                active ? "text-[var(--on-citron)]" : "text-white/75"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          data-tab-key="more"
          onClick={() => setMobileMoreOpen(true)}
          aria-label="Abrir menu completo"
          className={`relative z-10 flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
            mobileActiveKey === "more" ? "text-[var(--on-citron)]" : "text-white/75"
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>Mais</span>
        </button>
      </nav>

      {/* MOBILE ALL-PAGES BOTTOM SHEET DRAWER */}
      {mobileMoreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu completo"
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div
            ref={mobileSheetRef}
            className="w-full max-h-[84vh] rounded-t-[26px] bg-[var(--surface)] border-t border-[var(--line-2)] p-5 overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[16px] font-extrabold text-[var(--text)]">{snap?.workspace.name ?? "Talvo"}</div>
                <div className="text-[12px] text-[var(--muted)]">{crm.userName} · {crm.mode === "demo" ? "Modo demonstração" : crm.userRoleTitle}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Fechar menu"
                className="w-9 h-9 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3-column Quick Actions */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "new_bill" as const, label: "Nova conta", icon: <Receipt className="w-4 h-4" /> },
                { id: "move_money" as const, label: "Transferir", icon: <ArrowLeftRight className="w-4 h-4" /> },
                { id: "upload_media" as const, label: "Anexar mídia", icon: <Upload className="w-4 h-4" /> },
              ].map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setActiveModal(qa.id);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-[var(--ink)] text-[var(--citron)] text-[12px] font-bold cursor-pointer"
                >
                  {qa.icon}
                  <span>{qa.label}</span>
                </button>
              ))}
            </div>

            {/* Full section directory */}
            <div className="space-y-4">
              {navGroups.map((g) => (
                <div key={g.title} className="space-y-1.5">
                  <div className="text-[11px] font-bold tracking-wider text-[var(--faint)]">{g.title}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {g.items.map((item) => (
                      <Link
                        key={item.id}
                        to={item.to}
                        onClick={() => setMobileMoreOpen(false)}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13px] font-semibold text-[var(--text)]"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className="text-[var(--muted)]">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="font-mono-num text-[11px] font-bold text-[var(--muted)]">{item.badge}</span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[var(--line)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setActiveModal("new_workspace");
                }}
                className="flex-1 py-2.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[13px] font-semibold text-[var(--text)] cursor-pointer"
              >
                + Novo workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  crm.signOut();
                  navigate("/login");
                }}
                className="px-4 py-2.5 rounded-full bg-[var(--bad)]/12 text-[var(--bad)] text-[13px] font-semibold cursor-pointer"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TALVO DARK CAPSULE TOASTS WITH CITRON UNDO */}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none"
      >
        {crm.toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 pl-4 pr-2.5 py-2.5 rounded-full bg-[var(--ink)] text-white border border-white/15 shadow-2xl text-[13px] font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-[var(--citron)] shrink-0" />
            <span>{t.text}</span>
            {t.onUndo && (
              <button
                type="button"
                onClick={() => {
                  t.onUndo?.();
                  crm.dismissToast(t.id);
                }}
                className="px-3 py-1 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[12px] font-bold cursor-pointer"
              >
                {t.undoLabel ?? "Desfazer"}
              </button>
            )}
          </div>
        ))}
      </div>

      <QuickModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
};

export function openQuickModal(kind: QuickModalKind): void {
  window.dispatchEvent(new CustomEvent("talvo:open-modal", { detail: kind }));
}
