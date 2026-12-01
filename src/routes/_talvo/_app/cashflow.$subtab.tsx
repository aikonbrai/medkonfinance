import { createFileRoute } from "@tanstack/react-router";
import { CashflowPage } from "@/talvo/pages/CashflowPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/cashflow/$subtab")({
  head: () => pageHead("Fluxo de caixa", "Entradas, saídas e previsão de caixa para 30, 60 e 90 dias."),
  component: CashflowPage,
});
