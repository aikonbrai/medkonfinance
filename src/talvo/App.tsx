import React, { useState } from "react";
import { Navigate } from "./router-compat";
import { Building2, LogOut } from "lucide-react";
import { CrmProvider, useCrm } from "./context/CrmContext";
import { AppShell } from "./components/layout/AppShell";
import { AuthPage } from "./pages/AuthPage";
import type { CurrencyCode } from "./types/crm";

/**
 * Clean workspace onboarding screen shown if an authenticated user has 0 workspaces yet.
 */
const FirstWorkspaceOnboarding: React.FC = () => {
  const crm = useCrm();
  const [name, setName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("BRL");
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setErr(null);
    const error = await crm.createAdditionalWorkspace({ name, cnpj, currency });
    if (error) setErr(error);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[26px] bg-[var(--surface)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 rounded-2xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={crm.signOut}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sair
          </button>
        </div>
        <div>
          <h1 className="text-[22px] font-bold text-[var(--text)] tracking-[-0.02em]">
            Crie seu primeiro workspace
          </h1>
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Sua conta começa zerada, pronta para organizar as finanças reais da sua empresa.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome da empresa</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Studio Horizonte Ltda."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">CNPJ (opcional)</label>
              <input
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0001-00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)] font-mono-num"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Moeda</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
              >
                <option value="BRL">BRL (R$)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>
          {err && (
            <div className="p-3 rounded-xl bg-[var(--bad-bg)] text-[var(--bad)] text-[12.5px] font-medium">
              {err}
            </div>
          )}
          <button
            type="submit"
            disabled={crm.syncing}
            className="w-full py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[14px] font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            {crm.syncing ? "Preparando sua conta..." : "Começar agora"}
          </button>
        </form>
      </div>
    </div>
  );
};

export const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const crm = useCrm();

  if (crm.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center font-extrabold text-[18px] animate-pulse">
            T
          </div>
          <span className="text-[13px] font-medium text-[var(--muted)]">Carregando Talvo...</span>
        </div>
      </div>
    );
  }

  if (crm.mode === "unauthenticated") return <Navigate to="/login" replace />;
  if (!crm.snapshot) return <FirstWorkspaceOnboarding />;
  return <AppShell>{children}</AppShell>;
};

export const LoginGate: React.FC = () => {
  const crm = useCrm();
  if (!crm.loading && crm.mode !== "unauthenticated") return <Navigate to="/overview" replace />;
  return <AuthPage />;
};

export { CrmProvider };
