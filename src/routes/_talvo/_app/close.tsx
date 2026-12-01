import { createFileRoute } from "@tanstack/react-router";
import { ClosePage } from "@/talvo/pages/ClosePage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/close")({
  head: () => pageHead("Fechamento", "Checklist de fechamento do mês."),
  component: ClosePage,
});
