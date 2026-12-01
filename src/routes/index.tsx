import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Talvo · CRM & Gestão Financeira" },
      { name: "description", content: "Caixa, pagamentos, orçamentos e fechamento do mês em um só lugar." },
      { property: "og:title", content: "Talvo · CRM & Gestão Financeira" },
      { property: "og:description", content: "Caixa, pagamentos, orçamentos e fechamento do mês em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/overview" });
  },
});
