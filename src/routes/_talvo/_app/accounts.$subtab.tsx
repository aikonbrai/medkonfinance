import { createFileRoute } from "@tanstack/react-router";
import { AccountsPage } from "@/talvo/pages/AccountsPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/accounts/$subtab")({
  head: () => pageHead("Contas", "Contas bancárias, cartões, transações e transferências."),
  component: AccountsPage,
});
