import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../router-compat";
import { ArrowUpRight, RotateCcw, Send, Sparkles } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import { PageStage, SplitHeading } from "../components/ui/Primitives";
import { answerLedgerQuestion, type AssistantAnswer } from "../utils/finance";

interface ChatTurn {
  id: string;
  question: string;
  answer: AssistantAnswer;
}

const SUGGESTIONS = [
  "Quanto temos em caixa hoje?",
  "Quem nos deve dinheiro?",
  "O que vence esta semana?",
  "Quais orçamentos estão acima do limite?",
  "Quando o saldo pode ficar abaixo da reserva?",
  "Qual o custo da próxima folha de pagamento?",
];

export const AssistantPage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const consumedQueryRef = useRef<string | null>(null);

  const ask = (qText: string) => {
    const clean = qText.trim();
    if (!clean) return;
    const ans = answerLedgerQuestion(clean, snap);
    setTurns((prev) => [...prev, { id: `turn-${Date.now()}-${Math.random()}`, question: clean, answer: ans }]);
    setInput("");
  };

  useEffect(() => {
    const q = searchParams.get("q");
    if (q && q !== consumedQueryRef.current) {
      consumedQueryRef.current = q;
      const ans = answerLedgerQuestion(q, snap);
      setTurns((prev) => [...prev, { id: `turn-init-${Date.now()}`, question: q, answer: ans }]);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, snap]);

  return (
    <PageStage routeKey="assistant">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Pergunte ao Talvo" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Consulta instantânea diretamente sobre os saldos, faturas, contas, orçamentos e previsão do seu workspace.
          </p>
        </div>
        {turns.length > 0 && (
          <button
            type="button"
            onClick={() => setTurns([])}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar conversa
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main conversation panel */}
        <div
          data-anim="card"
          className="lg:col-span-8 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between min-h-[520px]"
        >
          <div className="space-y-4 overflow-y-auto pr-1">
            {turns.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--ink)] text-[var(--citron)] flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-bold text-[var(--text)]">
                      Como posso ajudar nas finanças de {snap.workspace.name}?
                    </h2>
                    <p className="text-[12px] text-[var(--muted)]">
                      Respostas calculadas na hora com base nos registros reais do seu livro-razão.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => ask(s)}
                      className="text-left p-3.5 rounded-[16px] bg-[var(--surface-2)] border border-[var(--line)] hover:border-[var(--ink)] dark:hover:border-[var(--citron)] text-[13px] font-medium text-[var(--text)] transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div key={turn.id} className="space-y-2.5">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] px-4 py-2.5 rounded-[18px] rounded-br-md bg-[var(--ink)] text-[var(--on-ink)] text-[13.5px] font-medium">
                      {turn.question}
                    </div>
                  </div>
                  <div className="p-4 rounded-[18px] rounded-bl-md bg-[var(--surface-2)] border border-[var(--line)] space-y-2.5">
                    <div className="text-[15px] font-bold text-[var(--text)]">{turn.answer.title}</div>
                    <p className="text-[13px] text-[var(--muted)] leading-relaxed">{turn.answer.summary}</p>
                    {turn.answer.highlights.length > 0 && (
                      <div className="rounded-[12px] bg-[var(--surface)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden">
                        {turn.answer.highlights.map((r, i) => (
                          <div key={i} className="px-3.5 py-2 flex items-center justify-between gap-2 text-[12.5px]">
                            <span className="text-[var(--text)] font-medium truncate">{r.label}</span>
                            <span
                              className={`font-mono-num font-bold shrink-0 ${
                                r.tone === "bad"
                                  ? "text-[var(--bad)]"
                                  : r.tone === "good"
                                    ? "text-[var(--good)]"
                                    : "text-[var(--text)]"
                              }`}
                            >
                              {r.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {turn.answer.routeHint && (
                      <Link
                        to={turn.answer.routeHint.to}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--text)] underline underline-offset-4 hover:opacity-80"
                      >
                        {turn.answer.routeHint.label}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="mt-4 pt-4 border-t border-[var(--line)] flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pergunte sobre saldo, faturas em aberto, aprovações ou orçamento..."
              className="flex-1 px-4 py-2.5 rounded-full bg-[var(--surface-2)] border border-[var(--line-2)] text-[13.5px] text-[var(--text)] focus:outline-none focus:border-[var(--ink)] dark:focus:border-[var(--citron)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Enviar
            </button>
          </form>
        </div>

        {/* Right panel: Live Ledger Scope */}
        <div
          data-anim="card"
          className="lg:col-span-4 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-4 self-start"
        >
          <div>
            <h3 className="text-[15px] font-bold text-[var(--text)]">O que o Talvo lê agora</h3>
            <p className="text-[12px] text-[var(--muted)] mt-0.5">
              Dados isolados do workspace <strong>{snap.workspace.name}</strong>
            </p>
          </div>

          <div className="space-y-2 text-[13px]">
            {[
              { label: "Contas bancárias", count: snap.accounts.length },
              { label: "Transações lançadas", count: snap.transactions.length },
              { label: "Contas a pagar", count: snap.bills.length },
              { label: "Faturas de clientes", count: snap.invoices.length },
              { label: "Categorias de orçamento", count: snap.budgets.length },
              { label: "Colaboradores na folha", count: snap.payrollPeople.length },
              { label: "Tarefas de fechamento", count: snap.closeTasks.length },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]"
              >
                <span className="text-[var(--muted)]">{item.label}</span>
                <span className="font-mono-num font-bold text-[var(--text)]">{item.count}</span>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-[14px] bg-[var(--citron-soft)] text-[12px] text-[var(--text)] leading-relaxed">
            As respostas consideram apenas os registros financeiros desta empresa, mantendo total privacidade entre suas contas.
          </div>
        </div>
      </div>
    </PageStage>
  );
};
