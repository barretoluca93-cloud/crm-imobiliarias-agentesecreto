import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { accountPlanQueryOptions } from "@/lib/crm-queries";
import { getPlan, PLANS, type PlanResource } from "@/lib/plans";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/plano")({
  head: () => crmHead("Plano", "Plano contratado, uso da conta e comparativo dos planos Recruta, Agente e Comando."),
  component: PlanPage,
});

const USAGE: { key: PlanResource; label: string }[] = [
  { key: "workspaces", label: "Empreendimentos" },
  { key: "leads", label: "Leads ativos" },
  { key: "users", label: "Usuários" },
];

function PlanPage() {
  const { workspaceId } = useWorkspace();
  const { data, isPending, isError } = useQuery(accountPlanQueryOptions(workspaceId));
  const current = getPlan(data?.plan);
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="border-b border-border pb-5">
        <h1 className="text-3xl font-semibold">Plano</h1>
        <p className="mt-2 text-sm text-muted-foreground">Para mudar de plano, fale com o Agente Secreto.</p>
      </header>

      {isError ? <p className="text-sm text-destructive">Não foi possível carregar o plano.</p> : null}
      {data ? (
        <section aria-labelledby="current-plan" className="rounded-lg bg-accent p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Plano atual</p>
          <h2 id="current-plan" className="mt-1 text-2xl font-semibold">{current.name} · {current.price}</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            {USAGE.map(({ key, label }) => {
              const used = data.usage[key];
              const limit = data.limits[key];
              const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
              return (
                <div key={key} className="rounded-md bg-card p-4">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold">{used.toLocaleString("pt-BR")} {limit ? `de ${limit.toLocaleString("pt-BR")}` : "· ilimitado"}</dd>
                  {limit ? <div className="mt-2 h-1.5 rounded-full bg-muted"><div className={`h-1.5 rounded-full ${pct >= 100 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div> : null}
                </div>
              );
            })}
          </dl>
        </section>
      ) : isPending ? <p className="text-sm text-muted-foreground">Carregando plano…</p> : null}

      <section aria-label="Planos disponíveis" className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <article key={plan.id} className={`rounded-lg border bg-card p-6 ${plan.id === current.id && data ? "border-primary ring-1 ring-primary" : "border-border"}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{plan.tag}</p>
              {plan.id === current.id && data ? <Badge>Seu plano</Badge> : null}
            </div>
            <h2 className="mt-2 text-xl font-semibold">{plan.name}</h2>
            <p className="mt-1 text-2xl font-semibold">{plan.price}</p>
            <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{f}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}
