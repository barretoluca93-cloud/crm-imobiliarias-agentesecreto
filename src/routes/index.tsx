import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Building2, KeyRound, LayoutDashboard, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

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
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) {
        setSignedInEmail(data.user.email);
      }
    });
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight">SkyTower Jacaré</p>
              <p className="text-xs text-muted-foreground">Viva esse horizonte</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {signedInEmail ? (
              <Button onClick={() => void navigate({ to: "/crm" })} size="sm">
                Abrir CRM
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link to="/auth">
                  Entrar no CRM
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-bronze">
            CRM Comercial · Rua Rio Grande do Sul, nº 69, Jacaré
          </p>
          <h1 className="mt-4 font-serif text-5xl tracking-tight text-foreground sm:text-6xl">
            Atendimento comercial e API ilimitada para o SkyTower Jacaré.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Centralize interessados, acompanhe follow-ups automáticos, gerencie o funil de vendas e conecte agentes ou
            automações com acesso total via API REST sem limites de requisições.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link to={signedInEmail ? "/crm" : "/auth"}>
                {signedInEmail ? "Ir para o Painel Comercial" : "Acessar o CRM"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <section className="mt-16 grid gap-6 border-t border-border pt-12 md:grid-cols-3">
          <div>
            <LayoutDashboard className="h-5 w-5 text-brand-bronze" />
            <h2 className="mt-3 text-base font-semibold">Painel & Funil Automático</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Indicadores em tempo real de leads quentes, visitas agendadas, propostas, vendas concluídas e alertas de
              follow-up.
            </p>
          </div>
          <div>
            <Users className="h-5 w-5 text-brand-bronze" />
            <h2 className="mt-3 text-base font-semibold">Planilha CRM - Leads Completa</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Todos os campos de qualificação, código sequencial STJ-0001, histórico cumulativo de conversas e listas
              suspensas editáveis.
            </p>
          </div>
          <div>
            <KeyRound className="h-5 w-5 text-brand-bronze" />
            <h2 className="mt-3 text-base font-semibold">Área de API Ilimitada</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Gere chaves de acesso e leia, adicione ou altere leads, listas, contexto e indicadores por endpoints REST
              com testador integrado.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
