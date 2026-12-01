import { createFileRoute } from "@tanstack/react-router";
import { PayrollPage } from "@/talvo/pages/PayrollPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/payroll/$subtab")({
  head: () => pageHead("Folha de pagamento", "Pessoas, salários e aprovação de folhas."),
  component: PayrollPage,
});
