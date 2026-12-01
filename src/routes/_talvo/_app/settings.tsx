import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/talvo/pages/SettingsPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/settings")({
  head: () => pageHead("Configurações", "Empresa, equipe e preferências do workspace."),
  component: SettingsPage,
});
