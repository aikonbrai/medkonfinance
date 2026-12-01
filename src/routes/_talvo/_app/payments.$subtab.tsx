import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/talvo/pages/PaymentsPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/payments/$subtab")({
  head: () => pageHead("Pagamentos", "Contas a pagar, faturas a receber e favorecidos."),
  component: PaymentsPage,
});
