import { createFileRoute } from "@tanstack/react-router";
import { IntegrationPage } from "@/talvo/pages/IntegrationPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/integration")({
  head: () => pageHead("Integração MEDKON", "Vendas, estornos e conciliação recebidos do MEDKON."),
  component: IntegrationPage,
});
