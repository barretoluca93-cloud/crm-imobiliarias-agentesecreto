import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CRM Digikasa — Empreendimentos, Leads & API" },
      {
        name: "description",
        content:
          "CRM Digikasa com contas independentes por empreendimento, gestão completa de leads, equipes e API REST ilimitada.",
      },
      { property: "og:title", content: "CRM Digikasa — Empreendimentos, Leads & API" },
      {
        property: "og:description",
        content:
          "CRM Digikasa com contas independentes por empreendimento, gestão completa de leads, equipes e API REST ilimitada.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

