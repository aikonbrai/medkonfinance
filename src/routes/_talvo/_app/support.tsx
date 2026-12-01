import { createFileRoute } from "@tanstack/react-router";
import { SupportPage } from "@/talvo/pages/SupportPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/support")({
  head: () => pageHead("Suporte", "Ajuda e contato com o suporte Talvo."),
  component: SupportPage,
});
