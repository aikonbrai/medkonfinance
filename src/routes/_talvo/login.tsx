import { createFileRoute } from "@tanstack/react-router";
import { LoginGate } from "@/talvo/App";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/login")({
  head: () => pageHead("Entrar", "Acesse o Talvo para gerenciar caixa, pagamentos e fechamento da sua empresa."),
  component: LoginGate,
});
