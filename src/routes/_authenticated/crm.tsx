import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { alertBadgeClass, alertLabel } from "@/lib/lead-badges";
import { computeDashboardMetrics, enrichLead, todayIsoDate } from "@/lib/crm-constants";
import { getOptionLabels, loadSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/crm")({
  head: () => ({
    meta: [
      { title: "Painel por Empreendimento — Agente Secreto CRM" },
      { name: "description", content: "Indicadores automáticos de vendas, funil e follow-ups do empreendimento selecionado." },
      { property: "og:title", content: "Painel por Empreendimento — Agente Secreto CRM" },
      { property: "og:description", content: "Indicadores automáticos de vendas, funil e follow-ups do empreendimento selecionado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => loadSelectedWorkspace(context.queryClient),
  component: PainelPage,
});

function formatBrl(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);
}

function PainelPage() {
  const { workspaceId, workspace } = useWorkspace();
  const { data } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const today = todayIsoDate();
  const enrichedLeads = data.leads.map((lead) => enrichLead(lead, today, data.relations.pipelines));
  const stages = getOptionLabels(data.listOptions, "etapa_funil");
  const metrics = computeDashboardMetrics(enrichedLeads, stages, data.relations.pipelines);

  const urgentLeads = enrichedLeads
    .filter((l) => l.alerta_followup === "AÇÃO ATRASADA" || l.alerta_followup === "RETOMAR CONTATO")
    .sort((x, y) => (x.alerta_followup === y.alerta_followup ? 0 : x.alerta_followup === "AÇÃO ATRASADA" ? -1 : 1))
    .slice(0, 8);
  const lostStages = new Set(["Perdido", ...data.relations.pipelines.map((p) => p.lost_stage)]);
  const wonStages = new Set(["Venda concluída", ...data.relations.pipelines.map((p) => p.won_stage)]);
  const maxStage = Math.max(1, ...metrics.por_etapa.map((s) => s.quantidade));

  const ledger = [
    { label: "Leads", value: String(metrics.total_leads) },
    { label: "Quentes", value: String(metrics.leads_quentes), tone: "text-status-danger" },
    { label: "Visitas agendadas", value: String(metrics.visitas_agendadas) },
    { label: "Propostas enviadas", value: String(metrics.propostas_enviadas) },
    { label: "Vendas concluídas", value: String(metrics.vendas_concluidas), tone: "text-status-ok" },
    { label: "Perdidos", value: String(metrics.leads_perdidos), tone: "text-muted-foreground" },
    ...(metrics.valor_total_propostas > 0 ? [{ label: "Em propostas", value: formatBrl(metrics.valor_total_propostas) }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="crm-kicker">{workspace.name}</p>
          <h1 className="mt-1 text-3xl font-semibold text-foreground sm:text-[2.5rem] sm:leading-tight">Painel comercial</h1>
        </div>
        <Button asChild>
          <Link to="/leads">
            <Plus className="mr-1.5 h-4 w-4" />
            Gerenciar leads
          </Link>
        </Button>
      </header>

      <section aria-label="Resumo dos leads" className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-4 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">
        {ledger.map((item) => (
          <div key={item.label} className="border-b border-r border-border px-5 py-4 xl:border-b-0 [&:last-child]:border-r-0 max-sm:[&:last-child:nth-child(odd)]:col-span-2">
            <p className={`crm-num whitespace-nowrap font-semibold ${item.tone ?? "text-foreground"} ${item.value.length > 6 ? "text-xl leading-[1.75rem]" : "text-[1.75rem] leading-none"}`}>{item.value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-labelledby="attention-title" className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-foreground pb-2">
            <h2 id="attention-title" className="text-lg font-semibold">Precisa de atenção</h2>
            <p className="text-sm text-muted-foreground">
              <span className="crm-num font-semibold text-status-danger">{metrics.followups_atrasados}</span> com ação atrasada e{" "}
              <span className="crm-num font-semibold text-status-warn">{metrics.retomar_contato}</span> para retomar contato
            </p>
          </div>
          {urgentLeads.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nenhum follow-up pendente. Todos os leads estão em dia.</p>
          ) : (
            <ul className="divide-y divide-border">
              {urgentLeads.map((lead) => (
                <li key={lead.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{lead.nome} <span className="crm-num ml-1 text-xs font-normal text-muted-foreground">{lead.code}</span></p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {lead.proxima_acao || lead.etapa_funil}
                      {lead.data_proxima_acao ? `, ${lead.data_proxima_acao.split("-").reverse().join("/")}` : ""}
                    </p>
                  </div>
                  <Badge variant="outline" className={`shrink-0 border-0 text-[11px] font-medium ${alertBadgeClass(lead.alerta_followup)}`}>
                    {alertLabel(lead.alerta_followup)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {metrics.followups_atrasados + metrics.retomar_contato > urgentLeads.length ? (
            <Link to="/leads" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">Ver todos na lista de leads</Link>
          ) : null}
        </section>

        <section aria-labelledby="funnel-title" className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 border-b-2 border-foreground pb-2">
            <h2 id="funnel-title" className="text-lg font-semibold">Leads por etapa</h2>
            <Link to="/funis" className="text-sm font-medium text-primary hover:underline">Abrir quadro</Link>
          </div>
          <ol className="mt-1">
            {metrics.por_etapa.map((stage) => {
              const tone = wonStages.has(stage.etapa) ? "bg-status-ok" : lostStages.has(stage.etapa) ? "bg-muted-foreground/40" : "bg-primary";
              return (
                <li key={stage.etapa} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_2rem] sm:grid-cols-[minmax(0,13.5rem)_minmax(0,1fr)_2rem] items-center gap-3 py-[0.45rem] text-sm">
                  <span className="truncate text-foreground/85" title={stage.etapa}>{stage.etapa}</span>
                  <span className="h-2.5 rounded-sm bg-muted" aria-hidden="true">
                    <span className={`block h-full rounded-sm ${tone}`} style={{ width: `${(stage.quantidade / maxStage) * 100}%` }} />
                  </span>
                  <span className="crm-num text-right font-semibold">{stage.quantidade}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
