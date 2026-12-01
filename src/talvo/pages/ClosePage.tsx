import React, { useMemo, useState } from "react";
import { Check, Download, ListChecks, Plus } from "lucide-react";
import { useCrm } from "../context/CrmContext";
import {
  EmptyStateBox,
  PageStage,
  SegmentedControl,
  SplitHeading,
  TalvoModal,
} from "../components/ui/Primitives";
import { DonutRing } from "../components/charts/DataViz";
import { exportToCsv, toInitials } from "../utils/finance";

type FilterMode = "all" | "mine" | "open" | "done";

export const ClosePage: React.FC = () => {
  const crm = useCrm();
  const snap = crm.snapshot!;

  const [filter, setFilter] = useState<FilterMode>("all");
  const [monthLabel, setMonthLabel] = useState("Outubro 2026");
  const [addOpen, setAddOpen] = useState(false);

  const [groupName, setGroupName] = useState("Conciliação bancária");
  const [title, setTitle] = useState("");
  const [ownerName, setOwnerName] = useState(crm.userName);
  const [dueLabel, setDueLabel] = useState("02 nov");

  const doneCount = useMemo(() => snap.closeTasks.filter((t) => t.done).length, [snap.closeTasks]);
  const totalCount = snap.closeTasks.length;

  const filteredTasks = useMemo(() => {
    return snap.closeTasks.filter((t) => {
      if (filter === "done") return t.done;
      if (filter === "open") return !t.done;
      if (filter === "mine") return t.owner_name.toLowerCase().includes(crm.userName.split(" ")[0].toLowerCase());
      return true;
    });
  }, [snap.closeTasks, filter, crm.userName]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof snap.closeTasks>();
    for (const t of filteredTasks) {
      const list = map.get(t.group_name) ?? [];
      list.push(t);
      map.set(t.group_name, list);
    }
    return Array.from(map.entries());
  }, [filteredTasks]);

  const groupProgress = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of snap.closeTasks) {
      const cur = map.get(t.group_name) ?? { total: 0, done: 0 };
      cur.total += 1;
      if (t.done) cur.done += 1;
      map.set(t.group_name, cur);
    }
    return Array.from(map.entries());
  }, [snap.closeTasks]);

  const ownersSummary = useMemo(() => {
    const map = new Map<string, { name: string; initials: string; open: number; done: number }>();
    for (const t of snap.closeTasks) {
      const existing = map.get(t.owner_name) ?? {
        name: t.owner_name,
        initials: t.owner_initials || toInitials(t.owner_name),
        open: 0,
        done: 0,
      };
      if (t.done) existing.done += 1;
      else existing.open += 1;
      map.set(t.owner_name, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.open - a.open);
  }, [snap.closeTasks]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await crm.createCloseTask({
      groupName: groupName.trim() || "Fechamento geral",
      title: title.trim(),
      ownerName: ownerName.trim() || crm.userName,
      dueLabel: dueLabel.trim() || "Em breve",
    });
    setTitle("");
    setAddOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      "talvo-fechamento-mensal.csv",
      ["Grupo", "Tarefa", "Responsável", "Prazo", "Status"],
      snap.closeTasks.map((t) => [
        t.group_name,
        t.title,
        t.owner_name,
        t.due_label,
        t.done ? "Concluída" : "Aberta",
      ]),
    );
    crm.pushToast({ text: "Checklist de fechamento exportado em CSV." });
  };

  return (
    <PageStage routeKey="close">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <SplitHeading text="Fechamento mensal" />
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Checklist colaborativo de conciliação, apuração fiscal e emissão dos demonstrativos do mês.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={monthLabel}
            onChange={(e) => setMonthLabel(e.target.value)}
            aria-label="Selecionar mês do fechamento"
            className="px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] cursor-pointer"
          >
            <option value="Outubro 2026">Outubro 2026</option>
            <option value="Setembro 2026">Setembro 2026</option>
            <option value="Agosto 2026">Agosto 2026</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line-2)] text-[13px] font-semibold text-[var(--text)] hover:bg-[var(--well)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar checklist
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar tarefa
          </button>
        </div>
      </div>

      {totalCount === 0 ? (
        <div data-anim="card">
          <EmptyStateBox
            icon={<ListChecks className="w-5 h-5" />}
            title="Seu checklist de fechamento está limpo"
            description="Adicione as etapas do fechamento contábil do seu workspace — conciliação bancária, faturas, folha e apuração fiscal."
            actionLabel="Criar primeira tarefa"
            onAction={() => setAddOpen(true)}
          />
        </div>
      ) : (
        <>
          {/* Summary 3-card row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              data-anim="card"
              className="lg:col-span-4 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 flex items-center gap-5"
            >
              <DonutRing
                size={132}
                segments={[
                  { label: "Concluídas", value: doneCount, color: "var(--good)" },
                  { label: "Abertas", value: Math.max(0, totalCount - doneCount), color: "var(--well)" },
                ]}
                centerTitle={`${doneCount}/${totalCount}`}
                centerSubtitle="concluídas"
              />
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--faint)]">
                  {monthLabel}
                </div>
                <div className="text-[18px] font-bold text-[var(--text)] mt-0.5">
                  {Math.round((doneCount / Math.max(1, totalCount)) * 100)}% finalizado
                </div>
                <p className="text-[12px] text-[var(--muted)] mt-1">
                  {totalCount - doneCount} etapa(s) pendente(s) antes de trancar o período.
                </p>
              </div>
            </div>

            <div
              data-anim="card"
              className="lg:col-span-4 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3"
            >
              <h2 className="text-[14px] font-bold text-[var(--text)]">Progresso por bloco</h2>
              <div className="space-y-2.5">
                {groupProgress.map(([grp, stat]) => {
                  const pct = Math.round((stat.done / Math.max(1, stat.total)) * 100);
                  return (
                    <div key={grp}>
                      <div className="flex items-center justify-between text-[12px] mb-1">
                        <span className="text-[var(--text)] font-medium truncate">{grp}</span>
                        <span className="font-mono-num text-[var(--muted)]">
                          {stat.done}/{stat.total}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--ink)] dark:bg-[var(--citron)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              data-anim="card"
              className="lg:col-span-4 rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5 space-y-3"
            >
              <h2 className="text-[14px] font-bold text-[var(--text)]">Quem está cuidando</h2>
              <div className="space-y-2">
                {ownersSummary.map((o) => (
                  <div key={o.name} className="flex items-center justify-between gap-2 text-[13px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[var(--well)] text-[var(--text)] text-[10px] font-bold flex items-center justify-center shrink-0">
                        {o.initials}
                      </span>
                      <span className="text-[var(--text)] font-medium truncate">{o.name}</span>
                    </div>
                    <span className="text-[11px] font-mono-num text-[var(--muted)] shrink-0">
                      {o.open} aberta(s) · {o.done} ok
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filter bar */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <SegmentedControl
              ariaLabel="Filtrar tarefas de fechamento"
              value={filter}
              onChange={(id) => setFilter(id as FilterMode)}
              options={[
                { id: "all", label: "Todas", count: totalCount },
                { id: "mine", label: "Minhas" },
                { id: "open", label: "Abertas", count: totalCount - doneCount },
                { id: "done", label: "Concluídas", count: doneCount },
              ]}
            />
          </div>

          {/* Grouped checklists */}
          <div className="space-y-4">
            {groups.map(([grp, tasks]) => (
              <div
                key={grp}
                data-anim="card"
                className="rounded-[22px] bg-[var(--surface)] border border-[var(--line)] p-5"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[15px] font-bold text-[var(--text)]">{grp}</h3>
                  <span className="text-[11px] font-mono-num text-[var(--muted)]">
                    {tasks.filter((t) => t.done).length}/{tasks.length} concluídas
                  </span>
                </div>
                <div className="divide-y divide-[var(--line)]">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      data-anim="row"
                      onClick={() => crm.toggleCloseTask(task.id)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-2)] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            task.done
                              ? "bg-[var(--ink)] border-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:border-[var(--citron)] dark:text-[var(--on-citron)]"
                              : "border-[var(--line-2)] bg-[var(--surface-2)]"
                          }`}
                        >
                          {task.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                        <span
                          className={`text-[13.5px] font-medium truncate ${
                            task.done ? "line-through text-[var(--muted)]" : "text-[var(--text)]"
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
                          <span className="w-5 h-5 rounded-full bg-[var(--well)] text-[9px] font-bold flex items-center justify-center text-[var(--text)]">
                            {task.owner_initials}
                          </span>
                          {task.owner_name}
                        </span>
                        <span className="text-[11px] font-mono-num px-2.5 py-0.5 rounded-full bg-[var(--well)] text-[var(--muted)]">
                          {task.due_label}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <TalvoModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Adicionar tarefa ao fechamento"
        subtitle="Salva automaticamente no workspace atual"
      >
        <form onSubmit={handleAddTask} className="space-y-3.5">
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Bloco / Grupo</label>
            <input
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Ex.: Conciliação bancária"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Descrição da tarefa</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Conferir extrato de cartões corporativos"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Responsável</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[var(--muted)] mb-1">Prazo</label>
              <input
                value={dueLabel}
                onChange={(e) => setDueLabel(e.target.value)}
                placeholder="Ex.: 03 nov"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-full text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--well)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold cursor-pointer"
            >
              Adicionar
            </button>
          </div>
        </form>
      </TalvoModal>
    </PageStage>
  );
};
