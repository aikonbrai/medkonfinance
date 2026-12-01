import { createFileRoute } from "@tanstack/react-router";
import { BudgetsPage } from "@/talvo/pages/BudgetsPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/budgets")({
  head: () => pageHead("Orçamentos", "Limites mensais por categoria e acompanhamento de gastos."),
  component: BudgetsPage,
});
