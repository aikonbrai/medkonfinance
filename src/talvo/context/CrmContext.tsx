import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  BankAccount,
  Bill,
  BillStatus,
  BudgetItem,
  CardTheme,
  CloseTask,
  CorporateCard,
  CrmSnapshot,
  CurrencyCode,
  Invoice,
  LoanContract,
  Payee,
  PayrollPerson,
  SavedReport,
  ToastMessage,
  Transaction,
  Workspace,
  WorkspaceSummaryItem,
} from "../types/crm";
import { createDemoSnapshot, createEmptySnapshot } from "../data/demoData";
import {
  getSupabaseAuthClient,
  invokeTalvoEdge,
  isSupabaseConfigured,
  uploadTalvoMedia,
} from "../services/supabaseClient";
import { toInitials, validateMediaFile } from "../utils/finance";
import { triggerCircularThemeTransition } from "../motion/config";

export type AppMode = "unauthenticated" | "demo" | "authenticated";

interface CrmContextValue {
  mode: AppMode;
  loading: boolean;
  syncing: boolean;
  theme: "light" | "dark";
  toggleTheme: (triggerEl?: HTMLElement | null) => void;
  userEmail: string | null;
  userName: string;
  userRoleTitle: string;
  workspaces: WorkspaceSummaryItem[];
  snapshot: CrmSnapshot | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;

  // Auth & Workspace Lifecycle
  enterDemoMode: () => void;
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signUpWithWorkspace: (params: {
    email: string;
    password: string;
    fullName: string;
    workspaceName: string;
    cnpj?: string;
    currency?: CurrencyCode;
  }) => Promise<string | null>;
  createAdditionalWorkspace: (params: {
    name: string;
    cnpj?: string;
    currency?: CurrencyCode;
  }) => Promise<string | null>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSnapshot: () => Promise<void>;

  // Domain Mutations (automatically persist via Deno Edge Functions when authenticated, or update local state in Demo Mode)
  createAccount: (input: { name: string; institution: string; accountType: BankAccount["account_type"]; balance: number; mask?: string; apy?: number }) => Promise<void>;
  transferMoney: (input: { fromAccountId: string; toAccountId: string; amount: number; memo: string }) => Promise<void>;
  createCard: (input: { label: string; holderName: string; cardType: "physical" | "virtual"; theme: CardTheme; monthlyLimit: number; description: string }) => Promise<void>;
  toggleCardFreeze: (cardId: string) => Promise<void>;
  updateCardLimit: (cardId: string, newLimit: number) => Promise<void>;
  createTransaction: (input: { description: string; sublabel: string; category: string; amount: number; txDate: string; accountId?: string; status?: "posted" | "pending" }) => Promise<void>;
  createBill: (input: { vendorName: string; description: string; category: string; dueDate: string; amount: number; payOn?: string }) => Promise<void>;
  updateBillStatus: (billId: string, status: BillStatus, payOn?: string | null) => Promise<void>;
  createInvoice: (input: { customerName: string; description: string; dueDate: string; amount: number }) => Promise<void>;
  markInvoicePaid: (invoiceId: string) => Promise<void>;
  remindInvoice: (invoiceId: string) => Promise<void>;
  createPayee: (input: { name: string; kind: "vendor" | "customer"; category: string; email: string; phone: string; paymentMethod: string }) => Promise<void>;
  upsertBudget: (input: { category: string; groupName: string; monthlyLimit: number; spentAmount?: number; monthKey?: string }) => Promise<void>;
  createLoan: (input: { name: string; lender: string; description: string; kind: "loan" | "credit_line"; borrowedAmount: number; balanceLeft: number; creditLimit: number; ratePct: number; monthlyPayment: number; totalPayments: number }) => Promise<void>;
  createPayrollPerson: (input: { fullName: string; roleTitle: string; payType: "salary" | "hourly"; annualSalary: number; hourlyRate: number; defaultHours: number }) => Promise<void>;
  updatePersonHours: (personId: string, hours: number) => void;
  approvePayrollRun: (runId: string) => Promise<void>;
  toggleCloseTask: (taskId: string) => Promise<void>;
  createCloseTask: (input: { groupName: string; title: string; ownerName: string; dueLabel: string }) => Promise<void>;
  saveReportView: (input: { name: string; metric: string; rangeKey: string }) => Promise<void>;
  updateCompanyProfile: (patch: Partial<Workspace>) => Promise<void>;
  inviteTeammate: (input: { fullName: string; email: string; jobTitle: string; role: "admin" | "controller" | "member" | "viewer" }) => Promise<void>;
  uploadMediaAttachment: (params: {
    file: File;
    folder: "receipts" | "bills" | "invoices" | "logos" | "avatars";
    entityType?: "transaction" | "bill" | "workspace_logo";
    entityId?: string;
  }) => Promise<string | null>;
}

const CrmContext = createContext<CrmContextValue | null>(null);

export const CrmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      if (search.get("autostart") === "1" || search.get("demo") === "1") {
        return "demo";
      }
    }
    return "unauthenticated";
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("talvo_theme");
      if (saved === "dark" || saved === "light") return saved;
    }
    return "light";
  });
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("Priya Raman");
  const [userRoleTitle, setUserRoleTitle] = useState<string>("Controller");
  const [workspaces, setWorkspaces] = useState<WorkspaceSummaryItem[]>([]);
  const [snapshot, setSnapshot] = useState<CrmSnapshot | null>(() => {
    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      if (search.get("autostart") === "1" || search.get("demo") === "1") {
        return createDemoSnapshot();
      }
    }
    return null;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const applyThemeDom = useCallback((next: "light" | "dark") => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem("talvo_theme", next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(
    (triggerEl?: HTMLElement | null) => {
      const next = theme === "light" ? "dark" : "light";
      triggerCircularThemeTransition(next, applyThemeDom, triggerEl);
    },
    [theme, applyThemeDom],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      const ttl = toast.onUndo ? 5500 : 3500;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, ttl);
    },
    [],
  );

  const loadAuthenticatedWorkspace = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const client = getSupabaseAuthClient();
      const { data: sessionRes } = await client.auth.getSession();
      const user = sessionRes.session?.user;
      if (!user) {
        setLoading(false);
        return;
      }

      setUserEmail(user.email ?? null);
      const wsListRes = await invokeTalvoEdge<{
        activeWorkspaceId: string | null;
        workspaces: WorkspaceSummaryItem[];
      }>("talvo-workspace", { action: "list_workspaces" });

      if (wsListRes.error || !wsListRes.data) {
        setLoading(false);
        return;
      }

      setWorkspaces(wsListRes.data.workspaces);

      if (wsListRes.data.workspaces.length === 0) {
        setMode("authenticated");
        setSnapshot(null);
        setLoading(false);
        return;
      }

      const activeItem =
        wsListRes.data.workspaces.find((w) => w.id === wsListRes.data?.activeWorkspaceId) ??
        wsListRes.data.workspaces[0];

      setUserName(activeItem.memberName || user.email?.split("@")[0] || "Usuário");
      setUserRoleTitle(activeItem.jobTitle || "Administrador");

      // Refresh token once to make sure app_metadata.talvo_workspace_id is up to date
      const snapRes = await invokeTalvoEdge<CrmSnapshot>("talvo-api", { action: "get_snapshot" });
      if (snapRes.data && snapRes.data.workspace) {
        setSnapshot(snapRes.data);
        setMode("authenticated");
      } else {
        setSnapshot(createEmptySnapshot(activeItem.workspace, activeItem.memberName, user.email ?? ""));
        setMode("authenticated");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "demo") {
      setLoading(false);
      return;
    }
    loadAuthenticatedWorkspace();
  }, [mode, loadAuthenticatedWorkspace]);

  const enterDemoMode = useCallback(() => {
    const demo = createDemoSnapshot();
    setSnapshot(demo);
    setUserEmail("priya@kettlewick.com.br");
    setUserName("Priya Raman");
    setUserRoleTitle("Controller");
    setWorkspaces([
      {
        id: demo.workspace.id,
        role: "admin",
        memberName: "Priya Raman",
        jobTitle: "Controller",
        workspace: demo.workspace,
      },
    ]);
    setMode("demo");
    setLoading(false);
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      if (!isSupabaseConfigured) {
        return "O serviço de autenticação não está disponível neste momento.";
      }
      setSyncing(true);
      try {
        const client = getSupabaseAuthClient();
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          return error.message === "Invalid login credentials"
            ? "E-mail ou senha incorretos."
            : error.message;
        }
        await loadAuthenticatedWorkspace();
        pushToast({ text: "Bem-vindo de volta ao Talvo." });
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [loadAuthenticatedWorkspace, pushToast],
  );

  const signUpWithWorkspace = useCallback(
    async (params: {
      email: string;
      password: string;
      fullName: string;
      workspaceName: string;
      cnpj?: string;
      currency?: CurrencyCode;
    }): Promise<string | null> => {
      if (!isSupabaseConfigured) {
        return "O serviço de cadastro não está disponível neste momento.";
      }
      setSyncing(true);
      try {
        const client = getSupabaseAuthClient();
        const { data: signUpData, error: signUpErr } = await client.auth.signUp({
          email: params.email.trim(),
          password: params.password,
          options: {
            data: { full_name: params.fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpErr) {
          return signUpErr.message;
        }
        if (!signUpData.session) {
          return "Conta criada! Verifique seu e-mail para confirmar o acesso e depois faça login.";
        }

        // Provision brand-new CLEAN workspace via Edge Function (ZERO mock data!)
        const wsRes = await invokeTalvoEdge<{ workspace: Workspace; requiresTokenRefresh?: boolean }>(
          "talvo-workspace",
          {
            action: "create_workspace",
            name: params.workspaceName.trim(),
            legalName: params.workspaceName.trim(),
            cnpj: params.cnpj?.trim() ?? "",
            fullName: params.fullName.trim(),
            currency: params.currency ?? "BRL",
          },
        );
        if (wsRes.error || !wsRes.data) {
          return wsRes.error ?? "Erro ao criar workspace.";
        }

        await client.auth.refreshSession();
        await loadAuthenticatedWorkspace();
        pushToast({ text: `Workspace "${params.workspaceName.trim()}" criado limpo e pronto para uso.` });
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [loadAuthenticatedWorkspace, pushToast],
  );

  const createAdditionalWorkspace = useCallback(
    async (params: { name: string; cnpj?: string; currency?: CurrencyCode }): Promise<string | null> => {
      if (mode === "demo") {
        const freshWs: Workspace = {
          id: `ws-${Date.now()}`,
          name: params.name.trim(),
          legal_name: params.name.trim(),
          cnpj: params.cnpj?.trim() ?? "",
          phone: "",
          address: "",
          billing_email: userEmail ?? "",
          fiscal_year_start: 1,
          currency: params.currency ?? "BRL",
          buffer_amount: 50000,
          approval_threshold: 10000,
        };
        const empty = createEmptySnapshot(freshWs, userName, userEmail ?? "");
        setSnapshot(empty);
        setWorkspaces((prev) => [
          ...prev,
          { id: freshWs.id, role: "admin", memberName: userName, jobTitle: "Administrador", workspace: freshWs },
        ]);
        pushToast({ text: `Empresa "${freshWs.name}" criada e pronta para começar.` });
        return null;
      }

      setSyncing(true);
      try {
        const res = await invokeTalvoEdge<{ workspace: Workspace }>("talvo-workspace", {
          action: "create_workspace",
          name: params.name.trim(),
          cnpj: params.cnpj?.trim() ?? "",
          fullName: userName,
          currency: params.currency ?? "BRL",
        });
        if (res.error) return res.error;
        const client = getSupabaseAuthClient();
        await client.auth.refreshSession();
        await loadAuthenticatedWorkspace();
        pushToast({ text: `Workspace "${params.name.trim()}" criado limpo e ativo.` });
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [mode, userEmail, userName, loadAuthenticatedWorkspace, pushToast],
  );

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      if (mode === "demo") {
        if (workspaceId === "demo-kettlewick") {
          setSnapshot(createDemoSnapshot());
        }
        return;
      }
      setSyncing(true);
      try {
        const res = await invokeTalvoEdge("talvo-workspace", {
          action: "switch_workspace",
          workspaceId,
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
        const client = getSupabaseAuthClient();
        await client.auth.refreshSession();
        await loadAuthenticatedWorkspace();
        pushToast({ text: "Workspace alternado com sucesso." });
      } finally {
        setSyncing(false);
      }
    },
    [mode, loadAuthenticatedWorkspace, pushToast],
  );

  const signOut = useCallback(async () => {
    if (mode === "authenticated" && isSupabaseConfigured) {
      const client = getSupabaseAuthClient();
      await client.auth.signOut();
    }
    setSnapshot(null);
    setWorkspaces([]);
    setUserEmail(null);
    setMode("unauthenticated");
  }, [mode]);

  const refreshSnapshot = useCallback(async () => {
    if (mode !== "authenticated") return;
    setSyncing(true);
    try {
      const res = await invokeTalvoEdge<CrmSnapshot>("talvo-api", { action: "get_snapshot" });
      if (res.data) setSnapshot(res.data);
    } finally {
      setSyncing(false);
    }
  }, [mode]);

  // --- DOMAIN MUTATIONS ---

  const createAccount = useCallback(
    async (input: { name: string; institution: string; accountType: BankAccount["account_type"]; balance: number; mask?: string; apy?: number }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<BankAccount>("talvo-api", { action: "create_account", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao criar conta.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, accounts: [...s.accounts, res.data!] } : s));
        pushToast({ text: `Conta "${res.data.name}" adicionada.` });
        return;
      }
      const created: BankAccount = {
        id: `acc-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        name: input.name,
        institution: input.institution || "Banco Principal",
        mask: input.mask || String(Math.floor(1000 + Math.random() * 9000)),
        account_type: input.accountType,
        balance: input.balance,
        apy: input.apy ?? (input.accountType === "treasury" ? 10.85 : 0),
      };
      setSnapshot((s) => (s ? { ...s, accounts: [...s.accounts, created] } : s));
      pushToast({ text: `Conta "${created.name}" adicionada.` });
    },
    [snapshot, mode, pushToast],
  );

  const transferMoney = useCallback(
    async (input: { fromAccountId: string; toAccountId: string; amount: number; memo: string }) => {
      if (!snapshot) return;
      const fromAcc = snapshot.accounts.find((a) => a.id === input.fromAccountId);
      const toAcc = snapshot.accounts.find((a) => a.id === input.toAccountId);
      if (!fromAcc || !toAcc || input.amount <= 0) return;

      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-api", { action: "transfer_money", ...input });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
        await refreshSnapshot();
        pushToast({ text: `Transferência de R$ ${input.amount.toLocaleString("pt-BR")} concluída.` });
        return;
      }

      const prev = snapshot;
      const today = "2026-10-20";
      setSnapshot((s) => {
        if (!s) return s;
        return {
          ...s,
          accounts: s.accounts.map((a) => {
            if (a.id === fromAcc.id) return { ...a, balance: a.balance - input.amount };
            if (a.id === toAcc.id) return { ...a, balance: a.balance + input.amount };
            return a;
          }),
          transactions: [
            {
              id: `tx-tr-${Date.now()}`,
              workspace_id: s.workspace.id,
              account_id: fromAcc.id,
              account_label: `${fromAcc.name} ••${fromAcc.mask}`,
              tx_date: today,
              description: `Transferência para ${toAcc.name}`,
              sublabel: input.memo || "Transferência interna",
              category: "Transferência",
              amount: -input.amount,
              status: "posted",
              receipt_status: "not_required",
            },
            ...s.transactions,
          ],
        };
      });
      pushToast({
        text: `R$ ${input.amount.toLocaleString("pt-BR")} movidos para ${toAcc.name}`,
        undoLabel: "Desfazer",
        onUndo: () => setSnapshot(prev),
      });
    },
    [snapshot, mode, refreshSnapshot, pushToast],
  );

  const createCard = useCallback(
    async (input: { label: string; holderName: string; cardType: "physical" | "virtual"; theme: CardTheme; monthlyLimit: number; description: string }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<CorporateCard>("talvo-api", { action: "create_card", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao emitir cartão.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, cards: [res.data!, ...s.cards] } : s));
        pushToast({ text: `Cartão ${res.data.label} ••${res.data.last4} emitido.` });
        return;
      }
      const created: CorporateCard = {
        id: `card-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        label: input.label,
        holder_name: input.holderName,
        holder_initials: toInitials(input.holderName),
        last4: String(Math.floor(1000 + Math.random() * 9000)),
        card_type: input.cardType,
        theme: input.theme,
        exp_date: "10/29",
        monthly_limit: input.monthlyLimit,
        spent_month: 0,
        frozen: false,
        description: input.description,
      };
      setSnapshot((s) => (s ? { ...s, cards: [created, ...s.cards] } : s));
      pushToast({ text: `Cartão ${created.label} ••${created.last4} emitido.` });
    },
    [snapshot, mode, pushToast],
  );

  const toggleCardFreeze = useCallback(
    async (cardId: string) => {
      if (!snapshot) return;
      const target = snapshot.cards.find((c) => c.id === cardId);
      if (!target) return;
      const nextFrozen = !target.frozen;

      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<CorporateCard>("talvo-api", {
          action: "update_card",
          id: cardId,
          frozen: nextFrozen,
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              cards: s.cards.map((c) => (c.id === cardId ? { ...c, frozen: nextFrozen } : c)),
            }
          : s,
      );
      pushToast({
        text: nextFrozen
          ? `Cartão ${target.label} ••${target.last4} congelado.`
          : `Cartão ${target.label} ••${target.last4} reativado.`,
      });
    },
    [snapshot, mode, pushToast],
  );

  const updateCardLimit = useCallback(
    async (cardId: string, newLimit: number) => {
      if (!snapshot || newLimit <= 0) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-api", {
          action: "update_card",
          id: cardId,
          monthlyLimit: newLimit,
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              cards: s.cards.map((c) => (c.id === cardId ? { ...c, monthly_limit: newLimit } : c)),
            }
          : s,
      );
      pushToast({ text: `Limite mensal atualizado para R$ ${newLimit.toLocaleString("pt-BR")}.` });
    },
    [snapshot, mode, pushToast],
  );

  const createTransaction = useCallback(
    async (input: { description: string; sublabel: string; category: string; amount: number; txDate: string; accountId?: string; status?: "posted" | "pending" }) => {
      if (!snapshot) return;
      const acc = snapshot.accounts.find((a) => a.id === input.accountId) ?? snapshot.accounts[0];
      const accountLabel = acc ? `${acc.name} ••${acc.mask}` : "Conta Principal";

      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<Transaction>("talvo-api", {
          action: "create_transaction",
          ...input,
          accountId: acc?.id,
          accountLabel,
        });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao lançar transação.", tone: "bad" });
          return;
        }
        await refreshSnapshot();
        pushToast({ text: `Transação "${res.data.description}" registrada.` });
        return;
      }

      const created: Transaction = {
        id: `tx-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        account_id: acc?.id ?? null,
        account_label: accountLabel,
        tx_date: input.txDate,
        description: input.description,
        sublabel: input.sublabel,
        category: input.category,
        amount: input.amount,
        status: input.status ?? "posted",
        receipt_status: input.amount < 0 ? "missing" : "not_required",
      };
      setSnapshot((s) =>
        s
          ? {
              ...s,
              transactions: [created, ...s.transactions],
              accounts: acc
                ? s.accounts.map((a) => (a.id === acc.id ? { ...a, balance: a.balance + input.amount } : a))
                : s.accounts,
            }
          : s,
      );
      pushToast({ text: `Transação "${created.description}" registrada.` });
    },
    [snapshot, mode, refreshSnapshot, pushToast],
  );

  const createBill = useCallback(
    async (input: { vendorName: string; description: string; category: string; dueDate: string; amount: number; payOn?: string }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<Bill>("talvo-api", { action: "create_bill", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao cadastrar conta.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, bills: [res.data!, ...s.bills] } : s));
        pushToast({ text: `Conta ${res.data.code} cadastrada.` });
        return;
      }

      const status: BillStatus = input.amount >= snapshot.workspace.approval_threshold ? "needs_approval" : "to_review";
      const created: Bill = {
        id: `b-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        code: `CP-${Math.floor(4200 + Math.random() * 5000)}`,
        vendor_name: input.vendorName,
        vendor_initials: toInitials(input.vendorName),
        description: input.description,
        category: input.category,
        due_date: input.dueDate,
        pay_on: input.payOn || null,
        status,
        amount: input.amount,
      };
      setSnapshot((s) => (s ? { ...s, bills: [created, ...s.bills] } : s));
      pushToast({ text: `Conta ${created.code} (${created.vendor_name}) cadastrada.` });
    },
    [snapshot, mode, pushToast],
  );

  const updateBillStatus = useCallback(
    async (billId: string, status: BillStatus, payOn?: string | null) => {
      if (!snapshot) return;
      const prev = snapshot;
      const target = snapshot.bills.find((b) => b.id === billId);
      if (!target) return;

      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<Bill>("talvo-api", {
          action: "update_bill",
          id: billId,
          status,
          ...(payOn !== undefined ? { payOn } : {}),
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }

      setSnapshot((s) => {
        if (!s) return s;
        const nextBills = s.bills.map((b) =>
          b.id === billId ? { ...b, status, ...(payOn !== undefined ? { pay_on: payOn } : {}) } : b,
        );
        const nextAccounts =
          status === "paid" && target.status !== "paid"
            ? s.accounts.map((a) =>
                a.account_type === "operating" ? { ...a, balance: a.balance - target.amount } : a,
              )
            : s.accounts;
        return { ...s, bills: nextBills, accounts: nextAccounts };
      });

      const msg =
        status === "paid"
          ? `${target.vendor_name} (${target.code}) paga`
          : status === "scheduled"
            ? payOn
              ? `${target.vendor_name} reagendada para ${payOn}`
              : `${target.vendor_name} aprovada e agendada`
            : `${target.vendor_name} atualizada`;

      pushToast({
        text: msg,
        undoLabel: mode === "demo" ? "Desfazer" : undefined,
        onUndo: mode === "demo" ? () => setSnapshot(prev) : undefined,
      });
    },
    [snapshot, mode, pushToast],
  );

  const createInvoice = useCallback(
    async (input: { customerName: string; description: string; dueDate: string; amount: number }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<Invoice>("talvo-api", { action: "create_invoice", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao emitir fatura.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, invoices: [res.data!, ...s.invoices] } : s));
        pushToast({ text: `Fatura ${res.data.code} emitida.` });
        return;
      }
      const created: Invoice = {
        id: `inv-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        code: `FT-${Math.floor(1200 + Math.random() * 8000)}`,
        customer_name: input.customerName,
        customer_initials: toInitials(input.customerName),
        description: input.description,
        issued_date: "2026-10-20",
        due_date: input.dueDate,
        status: "sent",
        amount: input.amount,
      };
      setSnapshot((s) => (s ? { ...s, invoices: [created, ...s.invoices] } : s));
      pushToast({ text: `Fatura ${created.code} enviada para ${created.customer_name}.` });
    },
    [snapshot, mode, pushToast],
  );

  const markInvoicePaid = useCallback(
    async (invoiceId: string) => {
      if (!snapshot) return;
      const prev = snapshot;
      const target = snapshot.invoices.find((i) => i.id === invoiceId);
      if (!target) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-api", { action: "update_invoice", id: invoiceId, status: "paid" });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, status: "paid" } : i)),
              accounts: s.accounts.map((a) =>
                a.account_type === "operating" ? { ...a, balance: a.balance + target.amount } : a,
              ),
            }
          : s,
      );
      pushToast({
        text: `R$ ${target.amount.toLocaleString("pt-BR")} de ${target.customer_name} recebido`,
        undoLabel: mode === "demo" ? "Desfazer" : undefined,
        onUndo: mode === "demo" ? () => setSnapshot(prev) : undefined,
      });
    },
    [snapshot, mode, pushToast],
  );

  const remindInvoice = useCallback(
    async (invoiceId: string) => {
      if (!snapshot) return;
      const target = snapshot.invoices.find((i) => i.id === invoiceId);
      if (!target) return;
      if (mode === "authenticated") {
        await invokeTalvoEdge("talvo-api", { action: "update_invoice", id: invoiceId, remind: true });
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              invoices: s.invoices.map((i) =>
                i.id === invoiceId ? { ...i, last_reminded_at: new Date().toISOString() } : i,
              ),
            }
          : s,
      );
      pushToast({ text: `Lembrete de cobrança enviado para ${target.customer_name}.` });
    },
    [snapshot, mode, pushToast],
  );

  const createPayee = useCallback(
    async (input: { name: string; kind: "vendor" | "customer"; category: string; email: string; phone: string; paymentMethod: string }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<Payee>("talvo-api", { action: "create_payee", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao cadastrar contato.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, payees: [...s.payees, res.data!] } : s));
        pushToast({ text: `${res.data.name} adicionado.` });
        return;
      }
      const created: Payee = {
        id: `p-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        name: input.name,
        initials: toInitials(input.name),
        kind: input.kind,
        category: input.category,
        email: input.email,
        phone: input.phone,
        payment_method: input.paymentMethod,
        total_volume: 0,
      };
      setSnapshot((s) => (s ? { ...s, payees: [created, ...s.payees] } : s));
      pushToast({ text: `${created.name} adicionado aos contatos.` });
    },
    [snapshot, mode, pushToast],
  );

  const upsertBudget = useCallback(
    async (input: { category: string; groupName: string; monthlyLimit: number; spentAmount?: number; monthKey?: string }) => {
      if (!snapshot) return;
      const monthKey = input.monthKey ?? "2026-10";
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<BudgetItem>("talvo-api", {
          action: "upsert_budget",
          ...input,
          monthKey,
        });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao salvar orçamento.", tone: "bad" });
          return;
        }
        setSnapshot((s) => {
          if (!s) return s;
          const exists = s.budgets.some((b) => b.category === res.data!.category);
          return {
            ...s,
            budgets: exists
              ? s.budgets.map((b) => (b.category === res.data!.category ? res.data! : b))
              : [...s.budgets, res.data!],
          };
        });
        return;
      }

      setSnapshot((s) => {
        if (!s) return s;
        const existing = s.budgets.find((b) => b.category === input.category);
        if (existing) {
          return {
            ...s,
            budgets: s.budgets.map((b) =>
              b.category === input.category
                ? { ...b, monthly_limit: Math.max(0, input.monthlyLimit) }
                : b,
            ),
          };
        }
        const created: BudgetItem = {
          id: `bg-${Date.now()}`,
          workspace_id: s.workspace.id,
          month_key: monthKey,
          category: input.category,
          group_name: input.groupName,
          monthly_limit: Math.max(0, input.monthlyLimit),
          spent_amount: input.spentAmount ?? 0,
        };
        return { ...s, budgets: [...s.budgets, created] };
      });
    },
    [snapshot, mode, pushToast],
  );

  const createLoan = useCallback(
    async (input: { name: string; lender: string; description: string; kind: "loan" | "credit_line"; borrowedAmount: number; balanceLeft: number; creditLimit: number; ratePct: number; monthlyPayment: number; totalPayments: number }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<LoanContract>("talvo-api", { action: "create_loan", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao cadastrar contrato.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, loans: [...s.loans, res.data!] } : s));
        pushToast({ text: `Contrato "${res.data.name}" cadastrado.` });
        return;
      }
      const created: LoanContract = {
        id: `ln-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        name: input.name,
        lender: input.lender,
        description: input.description,
        kind: input.kind,
        borrowed_amount: input.borrowedAmount,
        balance_left: input.balanceLeft,
        credit_limit: input.creditLimit,
        rate_pct: input.ratePct,
        monthly_payment: input.monthlyPayment,
        payments_made: 0,
        total_payments: input.totalPayments,
        next_payment_date: "2026-11-15",
        payoff_label: "Em andamento",
      };
      setSnapshot((s) => (s ? { ...s, loans: [...s.loans, created] } : s));
      pushToast({ text: `Contrato "${created.name}" adicionado.` });
    },
    [snapshot, mode, pushToast],
  );

  const createPayrollPerson = useCallback(
    async (input: { fullName: string; roleTitle: string; payType: "salary" | "hourly"; annualSalary: number; hourlyRate: number; defaultHours: number }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<PayrollPerson>("talvo-api", { action: "create_person", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao adicionar colaborador.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, payrollPeople: [...s.payrollPeople, res.data!] } : s));
        pushToast({ text: `${res.data.full_name} incluído na folha.` });
        return;
      }
      const created: PayrollPerson = {
        id: `pp-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        full_name: input.fullName,
        initials: toInitials(input.fullName),
        role_title: input.roleTitle,
        pay_type: input.payType,
        annual_salary: input.annualSalary,
        hourly_rate: input.hourlyRate,
        default_hours: input.defaultHours,
        active: true,
      };
      setSnapshot((s) => (s ? { ...s, payrollPeople: [...s.payrollPeople, created] } : s));
      pushToast({ text: `${created.full_name} adicionado à equipe.` });
    },
    [snapshot, mode, pushToast],
  );

  const updatePersonHours = useCallback((personId: string, hours: number) => {
    setSnapshot((s) =>
      s
        ? {
            ...s,
            payrollPeople: s.payrollPeople.map((p) =>
              p.id === personId ? { ...p, default_hours: Math.max(0, Math.min(200, hours)) } : p,
            ),
          }
        : s,
    );
  }, []);

  const approvePayrollRun = useCallback(
    async (runId: string) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-api", { action: "approve_payroll_run", id: runId });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              payrollRuns: s.payrollRuns.map((r) => (r.id === runId ? { ...r, status: "approved" } : r)),
            }
          : s,
      );
      pushToast({ text: "Folha de pagamento aprovada para débito automático." });
    },
    [snapshot, mode, pushToast],
  );

  const toggleCloseTask = useCallback(
    async (taskId: string) => {
      if (!snapshot) return;
      const target = snapshot.closeTasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextDone = !target.done;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-api", {
          action: "toggle_close_task",
          id: taskId,
          done: nextDone,
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              closeTasks: s.closeTasks.map((t) =>
                t.id === taskId ? { ...t, done: nextDone, done_at: nextDone ? new Date().toISOString() : null } : t,
              ),
            }
          : s,
      );
    },
    [snapshot, mode, pushToast],
  );

  const createCloseTask = useCallback(
    async (input: { groupName: string; title: string; ownerName: string; dueLabel: string }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<CloseTask>("talvo-api", { action: "create_close_task", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao criar tarefa.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, closeTasks: [...s.closeTasks, res.data!] } : s));
        pushToast({ text: "Tarefa adicionada ao fechamento." });
        return;
      }
      const created: CloseTask = {
        id: `ct-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        month_key: "2026-10",
        group_name: input.groupName,
        title: input.title,
        owner_name: input.ownerName || userName,
        owner_initials: toInitials(input.ownerName || userName),
        due_label: input.dueLabel || "Em breve",
        done: false,
      };
      setSnapshot((s) => (s ? { ...s, closeTasks: [...s.closeTasks, created] } : s));
      pushToast({ text: "Tarefa adicionada ao checklist." });
    },
    [snapshot, mode, userName, pushToast],
  );

  const saveReportView = useCallback(
    async (input: { name: string; metric: string; rangeKey: string }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge<SavedReport>("talvo-api", { action: "save_report", ...input });
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro ao salvar relatório.", tone: "bad" });
          return;
        }
        setSnapshot((s) => (s ? { ...s, savedReports: [res.data!, ...s.savedReports] } : s));
        pushToast({ text: `Visualização "${res.data.name}" salva.` });
        return;
      }
      const created: SavedReport = {
        id: `sr-${Date.now()}`,
        workspace_id: snapshot.workspace.id,
        name: input.name,
        metric: input.metric,
        range_key: input.rangeKey,
      };
      setSnapshot((s) => (s ? { ...s, savedReports: [created, ...s.savedReports] } : s));
      pushToast({ text: `Visualização "${created.name}" salva.` });
    },
    [snapshot, mode, pushToast],
  );

  const updateCompanyProfile = useCallback(
    async (patch: Partial<Workspace>) => {
      if (!snapshot) return;
      setSnapshot((s) => (s ? { ...s, workspace: { ...s.workspace, ...patch } } : s));
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-workspace", {
          action: "update_company",
          name: patch.name,
          legalName: patch.legal_name,
          cnpj: patch.cnpj,
          phone: patch.phone,
          address: patch.address,
          billingEmail: patch.billing_email,
          fiscalYearStart: patch.fiscal_year_start,
          currency: patch.currency,
          bufferAmount: patch.buffer_amount,
          approvalThreshold: patch.approval_threshold,
        });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
      }
      pushToast({ text: "Configurações do workspace salvas." });
    },
    [snapshot, mode, pushToast],
  );

  const inviteTeammate = useCallback(
    async (input: { fullName: string; email: string; jobTitle: string; role: "admin" | "controller" | "member" | "viewer" }) => {
      if (!snapshot) return;
      if (mode === "authenticated") {
        const res = await invokeTalvoEdge("talvo-workspace", { action: "invite_member", ...input });
        if (res.error) {
          pushToast({ text: res.error, tone: "bad" });
          return;
        }
        await refreshSnapshot();
        pushToast({ text: `Convite registrado para ${input.email}.` });
        return;
      }
      setSnapshot((s) =>
        s
          ? {
              ...s,
              members: [
                ...s.members,
                {
                  id: `m-${Date.now()}`,
                  workspace_id: s.workspace.id,
                  email: input.email,
                  full_name: input.fullName,
                  job_title: input.jobTitle,
                  role: input.role,
                  status: "invited",
                },
              ],
            }
          : s,
      );
      pushToast({ text: `Convite enviado para ${input.email}.` });
    },
    [snapshot, mode, refreshSnapshot, pushToast],
  );

  const uploadMediaAttachment = useCallback(
    async (params: {
      file: File;
      folder: "receipts" | "bills" | "invoices" | "logos" | "avatars";
      entityType?: "transaction" | "bill" | "workspace_logo";
      entityId?: string;
    }): Promise<string | null> => {
      const validationErr = validateMediaFile(params.file);
      if (validationErr) {
        pushToast({ text: validationErr, tone: "bad" });
        return null;
      }

      if (mode === "authenticated") {
        const res = await uploadTalvoMedia(params);
        if (res.error || !res.data) {
          pushToast({ text: res.error ?? "Erro no upload de mídia.", tone: "bad" });
          return null;
        }
        await refreshSnapshot();
        pushToast({ text: `Arquivo "${res.data.fileName}" salvo com segurança.` });
        return res.data.signedUrl;
      }

      // In Demo Mode, preview locally via Object URL without touching remote bucket
      const localUrl = URL.createObjectURL(params.file);
      setSnapshot((s) => {
        if (!s) return s;
        if (params.entityType === "transaction" && params.entityId) {
          return {
            ...s,
            transactions: s.transactions.map((t) =>
              t.id === params.entityId ? { ...t, receipt_url: localUrl, receipt_status: "attached" } : t,
            ),
          };
        }
        if (params.entityType === "bill" && params.entityId) {
          return {
            ...s,
            bills: s.bills.map((b) =>
              b.id === params.entityId ? { ...b, attachment_url: localUrl } : b,
            ),
          };
        }
        if (params.entityType === "workspace_logo") {
          return { ...s, workspace: { ...s.workspace, logo_url: localUrl } };
        }
        return s;
      });
      pushToast({ text: `Arquivo "${params.file.name}" anexado (prévia local no modo demonstração).` });
      return localUrl;
    },
    [mode, refreshSnapshot, pushToast],
  );

  const value = useMemo<CrmContextValue>(
    () => ({
      mode,
      loading,
      syncing,
      theme,
      toggleTheme,
      userEmail,
      userName,
      userRoleTitle,
      workspaces,
      snapshot,
      toasts,
      dismissToast,
      pushToast,
      enterDemoMode,
      signInWithPassword,
      signUpWithWorkspace,
      createAdditionalWorkspace,
      switchWorkspace,
      signOut,
      refreshSnapshot,
      createAccount,
      transferMoney,
      createCard,
      toggleCardFreeze,
      updateCardLimit,
      createTransaction,
      createBill,
      updateBillStatus,
      createInvoice,
      markInvoicePaid,
      remindInvoice,
      createPayee,
      upsertBudget,
      createLoan,
      createPayrollPerson,
      updatePersonHours,
      approvePayrollRun,
      toggleCloseTask,
      createCloseTask,
      saveReportView,
      updateCompanyProfile,
      inviteTeammate,
      uploadMediaAttachment,
    }),
    [
      mode,
      loading,
      syncing,
      theme,
      toggleTheme,
      userEmail,
      userName,
      userRoleTitle,
      workspaces,
      snapshot,
      toasts,
      dismissToast,
      pushToast,
      enterDemoMode,
      signInWithPassword,
      signUpWithWorkspace,
      createAdditionalWorkspace,
      switchWorkspace,
      signOut,
      refreshSnapshot,
      createAccount,
      transferMoney,
      createCard,
      toggleCardFreeze,
      updateCardLimit,
      createTransaction,
      createBill,
      updateBillStatus,
      createInvoice,
      markInvoicePaid,
      remindInvoice,
      createPayee,
      upsertBudget,
      createLoan,
      createPayrollPerson,
      updatePersonHours,
      approvePayrollRun,
      toggleCloseTask,
      createCloseTask,
      saveReportView,
      updateCompanyProfile,
      inviteTeammate,
      uploadMediaAttachment,
    ],
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
};

export function useCrm(): CrmContextValue {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error("useCrm must be used inside CrmProvider");
  return ctx;
}
