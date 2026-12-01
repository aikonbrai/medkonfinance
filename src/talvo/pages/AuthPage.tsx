import React, { useRef, useState } from "react";
import { useNavigate } from "../router-compat";
import { ArrowRight, Building2, Check, Lock, Mail, Play, ShieldCheck, User } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { SplitHeading } from "../components/ui/Primitives";
import type { CurrencyCode } from "../types/crm";
import { shakeElement } from "../motion/config";
import { supabase } from "@/integrations/supabase/client";

export const AuthPage: React.FC = () => {
  const crm = useCrm();
  const navigate = useNavigate();
  const formBoxRef = useRef<HTMLDivElement | null>(null);

  const [tab, setTab] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("BRL");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg("Informe seu e-mail para receber o link de definição de senha.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) setErrorMsg(error.message);
    else setInfoMsg("Enviamos um link para seu e-mail. Use-o para definir uma nova senha.");
  };

  const handleEnterDemo = () => {
    crm.enterDemoMode();
    navigate("/overview");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (tab === "login") {
        const err = await crm.signInWithPassword(email, password);
        if (err) {
          setErrorMsg(err);
          shakeElement(formBoxRef.current);
          return;
        }
        navigate("/overview");
      } else {
        if (workspaceName.trim().length < 2 || fullName.trim().length < 2) {
          setErrorMsg("Informe seu nome completo e o nome da empresa.");
          shakeElement(formBoxRef.current);
          return;
        }
        const err = await crm.signUpWithWorkspace({
          email,
          password,
          fullName,
          workspaceName,
          cnpj,
          currency,
        });
        if (err) {
          setErrorMsg(err);
          shakeElement(formBoxRef.current);
          return;
        }
        navigate("/overview");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] pl-10 pr-3.5 py-2.5 text-[14px] text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:border-[var(--text)]";

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Dark Editorial Brand Panel */}
        <section className="lg:col-span-5 talvo-card-ink p-7 sm:p-8 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-[var(--citron)] text-[var(--on-citron)] flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <circle cx="12" cy="12" r="7.5" />
                  <path d="M8.5 14.5L15.5 9.5" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <div className="text-[19px] font-extrabold tracking-tight text-white">Talvo</div>
                <div className="text-[12px] text-white/55">CRM & Gestão Financeira</div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-[-0.03em] leading-[1.15] text-white">
                Caixa, pagamentos e fechamento em um só lugar.
              </h2>
              <p className="text-[14px] text-white/65 leading-relaxed">
                Acompanhe saldos, organize pagamentos, controle orçamentos e feche o mês com tranquilidade e segurança.
              </p>
            </div>

            <ul className="space-y-2.5 text-[13px] text-white/80">
              {[
                "Comece do zero com os dados reais da sua empresa",
                "Previsão de fluxo de caixa para 30, 60 e 90 dias",
                "Guarde comprovantes, boletos e recibos em um só lugar",
                "Explore todos os recursos agora no modo demonstração",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[var(--citron)]/15 text-[var(--citron)] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-5 border-t border-white/10 space-y-3">
            <button
              type="button"
              onClick={handleEnterDemo}
              className="w-full py-3 px-4 rounded-full bg-[var(--citron)] text-[var(--on-citron)] text-[14px] font-extrabold hover:brightness-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Entrar no Modo Demonstração
            </button>
            <p className="text-[11.5px] text-white/50 text-center">
              Conheça o sistema na prática com uma empresa de exemplo.
            </p>
          </div>
        </section>

        {/* Right Auth & Clean Workspace Provisioning Card */}
        <section ref={formBoxRef} className="lg:col-span-7 talvo-card p-7 sm:p-9 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <p className="text-[12.5px] font-semibold text-[var(--muted)]">
                {tab === "login" ? "Acesso ao workspace" : "Cadastro de empresa"}
              </p>
              <SplitHeading
                text={tab === "login" ? "Entrar no Talvo" : "Criar novo workspace"}
                className="mt-1"
              />
            </div>

            <div className="inline-flex p-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setErrorMsg(null);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                  tab === "login"
                    ? "bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("signup");
                  setErrorMsg(null);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                  tab === "signup"
                    ? "bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                Cadastrar
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "signup" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="auth-fullname" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                      Seu nome completo
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-fullname"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ex: Camila Nogueira"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-wsname" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                      Nome do workspace (empresa)
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-wsname"
                        required
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder="Ex: Horizonte Tecnologia Ltda."
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="auth-cnpj" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                      CNPJ (opcional)
                    </label>
                    <input
                      id="auth-cnpj"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                      placeholder="00.000.000/0001-00"
                      className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-currency" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                      Moeda padrão
                    </label>
                    <select
                      id="auth-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full rounded-xl bg-[var(--surface-2)] border border-[var(--line-2)] px-3.5 py-2.5 text-[14px] text-[var(--text)]"
                    >
                      <option value="BRL">Real Brasileiro (R$)</option>
                      <option value="USD">Dólar Americano (US$)</option>
                      <option value="EUR">Euro (€)</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                E-mail corporativo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com.br"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className={inputCls}
                />
              </div>
            </div>

            {tab === "login" && (
              <div className="flex justify-end -mt-1">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--text)] underline underline-offset-2 cursor-pointer"
                >
                  Esqueci minha senha / primeiro acesso
                </button>
              </div>
            )}

            {infoMsg && (
              <div role="status" className="p-3 rounded-xl bg-[var(--good)]/10 border border-[var(--good)]/25 text-[13px] font-semibold text-[var(--good)]">
                {infoMsg}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="p-3 rounded-xl bg-[var(--bad)]/10 border border-[var(--bad)]/25 text-[13px] font-semibold text-[var(--bad)]">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[14px] font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>
                {submitting
                  ? "Entrando..."
                  : tab === "login"
                    ? "Acessar minha conta"
                    : "Criar minha empresa"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[var(--line)] flex items-center justify-between gap-3 text-[12px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[var(--good)]" />
              Seus dados financeiros protegidos com acesso seguro e criptografia
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
