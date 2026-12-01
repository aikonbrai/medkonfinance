import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/talvo/pages/ReportsPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/reports")({
  head: () => pageHead("Relatórios", "Relatórios financeiros e visualizações salvas."),
  component: ReportsPage,
});
