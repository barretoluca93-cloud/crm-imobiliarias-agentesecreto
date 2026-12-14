import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" },
      { rel: "icon", type: "image/png", href: "/agente-secreto-icon.png" },
    ],
    meta: [
      { title: "Agente Secreto — CRM para Imobiliárias" },
      {
        name: "description",
        content:
          "Acesse o CRM imobiliário oferecido pelo Agente Secreto para gerenciar leads, equipes e empreendimentos.",
      },
      { property: "og:title", content: "Agente Secreto — CRM para Imobiliárias" },
      {
        property: "og:description",
        content:
          "Acesse o CRM imobiliário oferecido pelo Agente Secreto para gerenciar leads, equipes e empreendimentos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

