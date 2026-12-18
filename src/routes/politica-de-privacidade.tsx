import { createFileRoute, Link } from "@tanstack/react-router";
import { PrivacyPolicyDocument } from "@/components/PrivacyPolicyDocument";
import logoFull from "@/assets/agente-secreto-logo.png.asset.json";

export const Route = createFileRoute("/politica-de-privacidade")({
  head: () => ({
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/agente-secreto-icon.png" },
    ],
    meta: [
      { title: "Política de Privacidade — Agente Secreto CRM" },
      {
        name: "description",
        content: "Como o CRM imobiliário Agente Secreto trata dados pessoais, conforme a LGPD.",
      },
      { property: "og:title", content: "Política de Privacidade — Agente Secreto CRM" },
      {
        property: "og:description",
        content: "Como o CRM imobiliário Agente Secreto trata dados pessoais, conforme a LGPD.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <main className="agente-secreto-login min-h-screen bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-6 sm:px-10">
        <Link to="/auth" className="flex items-center gap-3">
          <img
            src={logoFull.url}
            alt=""
            width={864}
            height={686}
            className="h-11 w-12 object-contain"
          />
          <span className="text-lg font-bold">
            Agente Secreto<span className="text-primary">.</span>
          </span>
        </Link>
        <Link to="/auth" className="text-sm font-semibold text-primary hover:underline">
          Entrar no CRM
        </Link>
      </header>
      <div className="mx-auto w-full max-w-5xl px-6 pb-16 pt-6 sm:px-10">
        <PrivacyPolicyDocument />
      </div>
    </main>
  );
}
