import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkyTower Jacaré — CRM Comercial & API" },
      {
        name: "description",
        content:
          "Painel comercial, gestão completa de leads do SkyTower Jacaré e API REST ilimitada para automações e integrações.",
      },
      { property: "og:title", content: "SkyTower Jacaré — CRM Comercial & API" },
      {
        property: "og:description",
        content:
          "Painel comercial, gestão completa de leads do SkyTower Jacaré e API REST ilimitada para automações e integrações.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

