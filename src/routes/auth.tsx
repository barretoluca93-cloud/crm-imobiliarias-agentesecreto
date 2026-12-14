import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/auth")({
  head: () => ({
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" },
      { rel: "icon", type: "image/png", href: "/agente-secreto-icon.png" },
    ],
    meta: [
      { title: "Entrar — Agente Secreto CRM" },
      { name: "description", content: "Acesse sua conta do CRM imobiliário oferecido pelo Agente Secreto." },
      { property: "og:title", content: "Entrar — Agente Secreto CRM" },
      { property: "og:description", content: "Acesse sua conta do CRM imobiliário oferecido pelo Agente Secreto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

