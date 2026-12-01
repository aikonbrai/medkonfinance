import { createFileRoute } from "@tanstack/react-router";
import { FinancingPage } from "@/talvo/pages/FinancingPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/financing/$subtab")({
  head: () => pageHead("Financiamento", "Empréstimos e linhas de crédito da empresa."),
  component: FinancingPage,
});
