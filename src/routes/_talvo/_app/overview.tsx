import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/talvo/pages/OverviewPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/overview")({
  head: () => pageHead("Visão geral", "Saldos, caixa e próximos passos da sua empresa em um só painel."),
  component: OverviewPage,
});
