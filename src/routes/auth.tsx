import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — CRM Digikasa" },
      { name: "description", content: "Acesse o CRM Digikasa e gerencie empreendimentos, leads, equipes e chaves de API." },
      { property: "og:title", content: "Entrar — CRM Digikasa" },
      { property: "og:description", content: "Acesse o CRM Digikasa e gerencie empreendimentos, leads, equipes e chaves de API." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

