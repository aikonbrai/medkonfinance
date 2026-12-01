import { createFileRoute } from "@tanstack/react-router";
import { TreasuryPage } from "@/talvo/pages/TreasuryPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/treasury")({
  head: () => pageHead("Tesouraria", "Reservas, rendimentos e colchão de caixa."),
  component: TreasuryPage,
});
