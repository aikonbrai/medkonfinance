import React, { useRef, useState } from "react";
import { Building2, Download, Shield, Upload, UserPlus } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { PageStage, SegmentedControl, SplitHeading } from "../components/ui/Primitives";
import type { CurrencyCode } from "../types/crm";
import { exportToCsv, formatCurrency, toInitials } from "../utils/finance";

type SettingsTab = "company" | "team" | "approvals" | "security" | "notifications" | "data";

const MONTHS_BR = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const SettingsPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const ws = snap.workspace;

  const [tab, setTab] = useState<SettingsTab>("company");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Company form
  const [name, setName] = useState(ws.name);
  const [legalName, setLegalName] = useState(ws.legal_name);
  const [cnpj, setCnpj] = useState(ws.cnpj);
  const [phone, setPhone] = useState(ws.phone);
  const [address, setAddress] = useState(ws.address);
  const [billingEmail, setBillingEmail] = useState(ws.billing_email);
  const [fiscalMonth, setFiscalMonth] = useState(ws.fiscal_year_start);
  const [currency, setCurrency] = useState<CurrencyCode>(ws.currency);
  const [bufferAmount, setBufferAmount] = useState(String(ws.buffer_amount));
  const [approvalThreshold, setApprovalThreshold] = useState(String(ws.approval_threshold));

  // Invite form
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invJob, setInvJob] = useState("Analista Financeiro");
  const [invRole, setInvRole] = useState<"admin" | "controller" | "member" | "viewer">("member");

  // Notification toggles
  const [notifDip, setNotifDip] = useState(true);
  const [notifApprovals, setNotifApprovals] = useState(true);
  const [notifClose, setNotifClose] = useState(true);
  const [notifDigest, setNotifDigest] = useState(false);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    await crm.updateCompanyProfile({
      name: name.trim() || ws.name,
      legal_name: legalName.trim() || name.trim(),
      cnpj: cnpj.trim(),
      phone: phone.trim(),
      address: address.trim(),
      billing_email: billingEmail.trim(),
      fiscal_year_start: fiscalMonth,
      currency,
      buffer_amount: Math.max(0, Number(bufferAmount) || 0),
      approval_threshold: Math.max(0, Number(approvalThreshold) || 0),
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      await crm.uploadMediaAttachment({
        file,
        folder: "logos",
        entityType: "workspace_logo",
        entityId: ws.id,
      });
    } finally {
      setUploadingLogo(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invName.trim() || !invEmail.trim()) return;
    await crm.inviteTeammate({
      fullName: invName.trim(),
      email: invEmail.trim(),
      jobTitle: invJob.trim() || "Membro",
      role: invRole,
    });
    setInvName("");
    setInvEmail("");
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `talvo-backup-${ws.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    crm.pushToast({ text: "Backup JSON do workspace baixado." });
  };

  const handleExportTxCsv = () => {
    exportToCsv(
      "talvo-transacoes.csv",
      ["Data", "Descrição", "Categoria", "Conta", "Valor", "Status"],
      snap.transactions.map((t) => [
        t.tx_date,
        t.description,
        t.category,
        t.account_label,
        t.amount,
        t.status,
      ]),
    );
    crm.pushToast({ text: "Extrato de transações exportado em CSV." });
  };

  return (
    <PageStage routeKey={`settings-${tab}`}>
      <div className="flex flex-col gap-3">
        <div>
          <SplitHeading text="Configurações" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Dados da empresa, equipe, regras de aprovação, privacidade e exportação dos seus registros.
          </p>
        </div>

        <div className="overflow-x-auto pb-1">
          <SegmentedControl
            ariaLabel="Seções de configurações"
            value={tab}
            onChange={(id) => setTab(id as SettingsTab)}
            options={[
              { id: "company", label: "Empresa" },
              { id: "team", label: "Equipe", count: snap.members.length },
              { id: "approvals", label: "Aprovações" },
              { id: "security", label: "Segurança" },
              { id: "notifications", label: "Notificações" },
              { id: "data", label: "Dados" },
            ]}
          />
        </div>
      </div>

      {tab === "company" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSaveCompany}
            data-anim="card"
            className="lg:col-span-7 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
              <div className="flex items-center gap-3">
                {ws.logo_url ? (
                  <img
                    src={ws.logo_url}
                    alt={`Logotipo ${ws.name}`}
                    className="w-12 h-12 rounded-2xl object-cover border border-[var(--line)]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center font-bold text-[16px]">
                    {toInitials(name || ws.name)}
                  </div>
                )}
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--text)]">Logotipo da empresa</h2>
                  <p className="text-[12px] text-[var(--muted)]">
                    PNG, JPG ou WebP até 5 MB · exibido nas suas faturas e no menu
                  </p>
                </div>
              </div>
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[12.5px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingLogo ? "Enviando..." : "Enviar logo"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome fantasia</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Razão social</label>
                <input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">CNPJ</label>
                <input
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0001-00"
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Telefone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Endereço fiscal</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">E-mail financeiro</label>
                <input
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Início do ano fiscal</label>
                <select
                  value={fiscalMonth}
                  onChange={(e) => setFiscalMonth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                >
                  {MONTHS_BR.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Moeda padrão</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                >
                  <option value="BRL">BRL (R$)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer"
              >
                Salvar alterações
              </button>
            </div>
          </form>

          {/* Live Invoice Preview */}
          <div
            data-anim="card"
            className="lg:col-span-5 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4 self-start"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--faint)]">
              Pré-visualização ao vivo da fatura
            </div>
            <div className="rounded-[18px] bg-[var(--surface-2)] border border-[var(--line)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {ws.logo_url ? (
                    <img src={ws.logo_url} alt="" className="w-9 h-9 rounded-xl object-cover" />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center font-bold text-[12px]">
                      {toInitials(name || ws.name)}
                    </div>
                  )}
                  <div>
                    <div className="text-[14px] font-bold text-[var(--text)]">{name || "Sua Empresa"}</div>
                    <div className="text-[11px] text-[var(--muted)]">{legalName || "Razão social"}</div>
                  </div>
                </div>
                <span className="font-mono-num text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--citron)] text-[var(--on-citron)]">
                  FT-2026-001
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--muted)] space-y-0.5">
                {cnpj && <div>CNPJ: {cnpj}</div>}
                {address && <div>{address}</div>}
                <div>
                  {billingEmail || "financeiro@empresa.com.br"}
                  {phone ? ` · ${phone}` : ""}
                </div>
              </div>
              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between text-[13px]">
                <span className="text-[var(--muted)]">Total de exemplo</span>
                <span className="font-mono-num font-extrabold text-[var(--text)]">
                  {formatCurrency(14800, currency, 2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "team" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div data-anim="card" className="lg:col-span-7 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3">
            <h2 className="text-[15px] font-bold text-[var(--text)]">Membros do workspace</h2>
            <div className="divide-y divide-[var(--line)]">
              {snap.members.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[var(--well)] text-[var(--text)] text-[11px] font-bold flex items-center justify-center shrink-0">
                      {toInitials(m.full_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--text)] truncate">{m.full_name}</div>
                      <div className="text-[12px] text-[var(--muted)] truncate">
                        {m.email} · {m.job_title}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[var(--well)] text-[var(--text)] shrink-0">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleInvite}
            data-anim="card"
            className="lg:col-span-5 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3.5 self-start"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[var(--text)]" />
              <h2 className="text-[15px] font-bold text-[var(--text)]">Convidar pessoa</h2>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Nome completo</label>
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Ex.: Rafael Mendes"
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">E-mail corporativo</label>
              <input
                required
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="rafael@empresa.com.br"
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Cargo</label>
                <input
                  value={invJob}
                  onChange={(e) => setInvJob(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Perfil de acesso</label>
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as typeof invRole)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
                >
                  <option value="admin">Administrador</option>
                  <option value="controller">Controller</option>
                  <option value="member">Membro</option>
                  <option value="viewer">Leitura</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Enviar convite
            </button>
          </form>
        </div>
      )}

      {tab === "approvals" && (
        <form
          onSubmit={handleSaveCompany}
          data-anim="card"
          className="max-w-2xl rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4"
        >
          <h2 className="text-[16px] font-bold text-[var(--text)]">Alçadas e reserva de caixa</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                Exigir aprovação acima de (R$)
              </label>
              <input
                type="number"
                step="500"
                value={approvalThreshold}
                onChange={(e) => setApprovalThreshold(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
              <p className="text-[11.5px] text-[var(--muted)] mt-1">
                Contas a pagar acima desse valor entram automaticamente em "Aguardando aprovação".
              </p>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">
                Reserva mínima de caixa operacional (R$)
              </label>
              <input
                type="number"
                step="1000"
                value={bufferAmount}
                onChange={(e) => setBufferAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)] font-mono-num"
              />
              <p className="text-[11.5px] text-[var(--muted)] mt-1">
                Usada na linha de referência da Previsão de 30, 60 e 90 dias para avisar quando o caixa ficar apertado.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Salvar regras
            </button>
          </div>
        </form>
      )}

      {tab === "security" && (
        <div data-anim="card" className="max-w-2xl rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[var(--good)]" />
            <h2 className="text-[16px] font-bold text-[var(--text)]">Privacidade e proteção dos seus dados</h2>
          </div>
          <div className="space-y-2.5 text-[13px] text-[var(--muted)]">
            <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]">
              <strong className="text-[var(--text)] block">Acesso exclusivo da sua empresa</strong>
              Todas as informações financeiras ficam separadas por empresa e protegidas por autenticação individual. Apenas pessoas convidadas para a sua equipe podem visualizar ou editar seus dados.
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]">
              <strong className="text-[var(--text)] block">Comprovantes e documentos privados</strong>
              Seus recibos, boletos e logotipos são armazenados com criptografia e links privados de acesso temporário, garantindo a confidencialidade da sua operação.
            </div>
          </div>
        </div>
      )}

      {tab === "notifications" && (
        <div data-anim="card" className="max-w-2xl rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-3">
          <h2 className="text-[16px] font-bold text-[var(--text)]">Preferências de alerta</h2>
          {[
            { label: "Alerta quando o caixa cair abaixo da reserva mínima", val: notifDip, set: setNotifDip },
            { label: "Novas contas aguardando aprovação", val: notifApprovals, set: setNotifApprovals },
            { label: "Lembretes de tarefas do fechamento mensal", val: notifClose, set: setNotifClose },
            { label: "Resumo semanal por e-mail às segundas-feiras", val: notifDigest, set: setNotifDigest },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] cursor-pointer"
            >
              <span className="text-[13.5px] font-medium text-[var(--text)]">{item.label}</span>
              <input
                type="checkbox"
                checked={item.val}
                onChange={(e) => {
                  item.set(e.target.checked);
                  crm.pushToast({ text: "Preferência de notificação atualizada." });
                }}
                className="w-4 h-4 accent-[var(--ink)] dark:accent-[var(--citron)]"
              />
            </label>
          ))}
        </div>
      )}

      {tab === "data" && (
        <div data-anim="card" className="max-w-2xl rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[var(--text)]" />
            <h2 className="text-[16px] font-bold text-[var(--text)]">Portabilidade e exportação</h2>
          </div>
          <p className="text-[13px] text-[var(--muted)]">
            Baixe seus registros do workspace <strong>{ws.name}</strong> a qualquer momento em formato aberto CSV ou JSON completo.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportTxCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exportar transações (CSV)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Backup completo (JSON)
            </button>
          </div>
        </div>
      )}
    </PageStage>
  );
};
