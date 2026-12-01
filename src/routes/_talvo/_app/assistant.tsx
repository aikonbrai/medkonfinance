import { createFileRoute } from "@tanstack/react-router";
import { AssistantPage } from "@/talvo/pages/AssistantPage";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/_talvo/_app/assistant")({
  head: () => pageHead("Assistente", "Pergunte sobre as finanças da sua empresa."),
  component: AssistantPage,
});
