import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/AuthScreen";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — SkyTower Jacaré CRM" },
      { name: "description", content: "Acesse o CRM comercial do SkyTower Jacaré e gerencie leads e chaves de API." },
      { property: "og:title", content: "Entrar — SkyTower Jacaré CRM" },
      { property: "og:description", content: "Acesse o CRM comercial do SkyTower Jacaré e gerencie leads e chaves de API." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

