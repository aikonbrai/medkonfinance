import React, { useState } from "react";
import { BookOpen, Command, HelpCircle, Send, ShieldCheck } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { PageStage, SplitHeading } from "../components/ui/Primitives";

export const SupportPage: React.FC = () => {
  const crm = useCrm();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    crm.pushToast({ text: "Chamado enviado para a equipe de suporte Talvo." });
    setSubject("");
    setMessage("");
  };

  return (
    <PageStage routeKey="support">
      <div>
        <SplitHeading text="Suporte" />
        <p className="text-[13px] text-[var(--muted)] mt-1">
          Atalhos de produtividade, documentação operacional e canal direto de atendimento.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-4">
          <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Command className="w-4 h-4 text-[var(--text)]" />
              <h2 className="text-[15px] font-bold text-[var(--text)]">Atalhos de teclado</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
              {[
                { key: "⌘K / Ctrl+K", desc: "Abrir paleta rápida e busca global" },
                { key: "Esc", desc: "Fechar janelas e menus abertos" },
                { key: "Visão geral", desc: "Aprovar contas e checar previsão de 30 dias" },
                { key: "Nova empresa", desc: "Cria um espaço zerado pronto para seus dados reais" },
              ].map((item) => (
                <div key={item.key} className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]">
                  <div className="font-mono-num text-[12px] font-bold text-[var(--text)]">{item.key}</div>
                  <div className="text-[12px] text-[var(--muted)] mt-0.5">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div data-anim="card" className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--text)]" />
              <h2 className="text-[15px] font-bold text-[var(--text)]">Perguntas frequentes</h2>
            </div>
            <div className="space-y-3 text-[13px]">
              <div>
                <div className="font-semibold text-[var(--text)]">
                  Por que uma nova empresa começa zerada?
                </div>
                <p className="text-[var(--muted)] mt-0.5">
                  O Modo Demonstração traz uma empresa de exemplo apenas para você explorar o sistema. Quando você cria sua própria conta, seu espaço começa limpo para receber seus números reais.
                </p>
              </div>
              <div>
                <div className="font-semibold text-[var(--text)]">
                  Quais tipos de comprovantes posso anexar?
                </div>
                <p className="text-[var(--muted)] mt-0.5">
                  Você pode anexar comprovantes, boletos e notas em JPG, PNG, WebP ou PDF (até 5 MB). Todos os arquivos ficam guardados com segurança e vinculados à conta ou transação correspondente.
                </p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          data-anim="card"
          className="lg:col-span-5 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-6 space-y-3.5 self-start"
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[var(--text)]" />
            <h2 className="text-[15px] font-bold text-[var(--text)]">Abrir chamado</h2>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Assunto</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex.: Dúvida sobre conciliação bancária"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Detalhes</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descreva como podemos ajudar..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[13.5px] text-[var(--text)] resize-none"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Enviar mensagem
          </button>
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--muted)] pt-1">
            <ShieldCheck className="w-4 h-4 text-[var(--good)] shrink-0" />
            Atendimento dedicado para contas corporativas.
          </div>
        </form>
      </div>
    </PageStage>
  );
};
