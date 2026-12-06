import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarCheck, CheckCircle2, Clock, FileText, Flame, Plus, Users, XCircle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { computeDashboardMetrics, enrichLead } from "@/lib/crm-constants";
import { getOptionLabels, loadSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/crm")({
  head: () => ({
    meta: [
      { title: "Painel por Empreendimento — CRM Digikasa" },
      { name: "description", content: "Indicadores automáticos de vendas, funil e follow-ups do empreendimento selecionado." },
      { property: "og:title", content: "Painel por Empreendimento — CRM Digikasa" },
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
  const enrichedLeads = data.leads.map((lead) => enrichLead(lead));
  const stages = getOptionLabels(data.listOptions, "etapa_funil");
  const metrics = computeDashboardMetrics(enrichedLeads, stages);

  const urgentLeads = enrichedLeads
    .filter((l) => l.alerta_followup === "AÇÃO ATRASADA" || l.alerta_followup === "RETOMAR CONTATO")
    .slice(0, 8);

  const kpis = [
    { label: "Leads cadastrados", value: metrics.total_leads, icon: Users, tone: "text-foreground" },
    { label: "Leads quentes", value: metrics.leads_quentes, icon: Flame, tone: "text-status-danger" },
    { label: "Visitas agendadas", value: metrics.visitas_agendadas, icon: CalendarCheck, tone: "text-primary" },
    { label: "Propostas enviadas", value: metrics.propostas_enviadas, icon: FileText, tone: "text-brand-bronze" },
    { label: "Vendas concluídas", value: metrics.vendas_concluidas, icon: CheckCircle2, tone: "text-status-ok" },
    { label: "Leads perdidos", value: metrics.leads_perdidos, icon: XCircle, tone: "text-muted-foreground" },
    { label: "Follow-ups atrasados", value: metrics.followups_atrasados, icon: AlertTriangle, tone: "text-status-danger" },
    { label: "Retomar contato", value: metrics.retomar_contato, icon: Clock, tone: "text-status-warn" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">{workspace.name}</p>
          <h1 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">Painel Comercial</h1>
          <p className="mt-1 text-sm text-muted-foreground">Indicadores automáticos a partir da aba CRM - Leads.</p>
        </div>
        <div className="flex items-center gap-2">
          {metrics.valor_total_propostas > 0 ? (
            <div className="rounded-md border border-border bg-card px-3 py-1.5 text-right">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Volume em propostas</p>
              <p className="font-mono text-sm font-semibold text-foreground">{formatBrl(metrics.valor_total_propostas)}</p>
            </div>
          ) : null}
          <Button asChild size="sm">
            <Link to="/leads">
              <Plus className="mr-1.5 h-4 w-4" />
              Gerenciar Leads
            </Link>
          </Button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
                <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
              </div>
              <p className={`mt-2 font-mono text-2xl font-semibold ${tone}`}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Leads por etapa do funil</CardTitle>
            <CardDescription>Distribuição atual nas etapas comerciais do empreendimento.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.por_etapa} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis
                    type="category"
                    dataKey="etapa"
                    width={170}
                    tick={{ fontSize: 11, fill: "var(--foreground)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "var(--radius)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="quantidade" name="Leads" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Alertas de follow-up</CardTitle>
            <CardDescription>Ações atrasadas ou leads há 3+ dias sem contato.</CardDescription>
          </CardHeader>
          <CardContent>
            {urgentLeads.length === 0 ? (
              <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Nenhum follow-up atrasado no momento.
              </div>
            ) : (
              <div className="space-y-2.5">
                {urgentLeads.map((lead) => (
                  <div key={lead.id} className="flex items-start justify-between gap-3 rounded-md border border-border p-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">{lead.code}</span>
                        <p className="truncate text-sm font-medium">{lead.nome}</p>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {lead.proxima_acao || lead.etapa_funil}
                        {lead.data_proxima_acao ? ` · ${lead.data_proxima_acao}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`shrink-0 border-0 text-[11px] font-medium ${
                        lead.alerta_followup === "AÇÃO ATRASADA" ? "crm-badge-danger" : "crm-badge-warn"
                      }`}
                    >
                      {lead.alerta_followup}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}