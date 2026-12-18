import { useSuspenseQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgentConversationsPanel } from "@/components/AgentConversationsPanel";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { insightsOptions } from "@/lib/operations-queries";
import { workspaceQueryOptions } from "@/lib/crm-queries";
import { groupCounts, isWon } from "@/lib/crm-insights";
import { crmIsoDate } from "@/lib/crm-constants";
import { downloadData, recordsToCsv } from "@/lib/export-data";
export function ReportsScreen() {
  const { workspaceId, workspace } = useWorkspace();
  const { data: base } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const { data } = useSuspenseQuery(insightsOptions(workspaceId));
  const [start, setStart] = useState(""), [end, setEnd] = useState("");
  const inPeriod = (value: string) => { const date = crmIsoDate(value); return (!start || date >= start) && (!end || date <= end); };
  const leads = base.leads.filter((l) => inPeriod(l.data_entrada));
  const won = leads.filter((l) => isWon(l, data.pipelines));
  const visits = data.activities.filter((a) => a['activity_type'] === 'Visita' && inPeriod(String(a['starts_at'])));
  const delays = leads.flatMap((l) => l.first_contact_at ? [Math.max(0, (Date.parse(l.first_contact_at) - Date.parse(l.created_at)) / 3600000)] : []);
  const groups = [{ title: 'Leads por origem', rows: groupCounts(leads.map((l) => l.origem_lead)) }, { title: 'Leads por corretor', rows: groupCounts(leads.map((l) => l.responsavel)) }, { title: 'Motivos de perda', rows: groupCounts(leads.filter((l) => l.etapa_funil === 'Perdido' || data.pipelines.some((p) => p.id === l.pipeline_id && p['lost_stage'] === l.etapa_funil)).map((l) => l.motivo_perda_pausa)) }];
  const metrics = [{ label: 'Leads recebidos', value: leads.length }, { label: 'Taxa de conversão', value: `${leads.length ? (won.length / leads.length * 100).toFixed(1) : '0'}%` }, { label: 'Primeiro atendimento médio', value: delays.length ? `${(delays.reduce((s, v) => s + v, 0) / delays.length).toFixed(1)} h` : 'Sem registros' }, { label: 'Visitas agendadas', value: visits.filter((a) => a['status'] === 'Pendente').length }, { label: 'Visitas realizadas', value: visits.filter((a) => a['status'] === 'Concluída').length }, { label: 'Fechamentos', value: won.length }, { label: 'Valor concluído', value: won.reduce((sum, l) => sum + (l.valor_proposta ?? 0), 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }];
  return <div className="mx-auto max-w-[1500px] space-y-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="crm-kicker">{workspace.name}</p><h1 className="mt-1 text-3xl font-semibold">Relatórios comerciais</h1></div><Button variant="outline" onClick={() => downloadData(`indicadores-${workspace.name}.csv`, recordsToCsv(metrics.map((m) => ({ indicador: m.label, valor: m.value }))), 'text/csv;charset=utf-8')}><Download className="mr-2 h-4 w-4" />Exportar relatório</Button></header>
    <Tabs defaultValue="indicadores" className="space-y-6"><TabsList><TabsTrigger value="indicadores">Indicadores</TabsTrigger><TabsTrigger value="conversas">Conversas do agente</TabsTrigger></TabsList>
    <TabsContent value="indicadores" className="space-y-6"><div className="flex flex-wrap gap-4"><div className="space-y-2"><Label htmlFor="report-start">Entrada desde</Label><Input id="report-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="report-end">Até</Label><Input id="report-end" type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} /></div></div>
    <section aria-label="Indicadores do período" className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-4 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">{metrics.map((metric) => <div key={metric.label} className="min-w-0 border-b border-r border-border px-5 py-4 xl:border-b-0 [&:last-child]:border-r-0"><p className={`crm-num whitespace-nowrap font-semibold leading-tight ${String(metric.value).length > 9 ? "text-lg" : "text-2xl"}`}>{metric.value}</p><p className="mt-1.5 text-xs text-muted-foreground">{metric.label}</p></div>)}</section>
    <div className="grid gap-6 lg:grid-cols-3">{groups.map((group) => <section key={group.title} className="min-w-0"><h2 className="border-b border-border pb-3 text-lg font-semibold">{group.title}</h2>{group.rows.length ? group.rows.map((r) => <div key={r.label} className="border-b border-border py-3"><div className="mb-2 flex justify-between gap-4 text-sm"><span className="break-words">{r.label}</span><strong>{r.count}</strong></div><Progress value={leads.length ? r.count / leads.length * 100 : 0} className="h-1.5" /></div>) : <p className="py-6 text-sm text-muted-foreground">Sem registros no período.</p>}</section>)}</div>
    <section><h2 className="mb-4 text-lg font-semibold">Desempenho da equipe</h2><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Corretor</TableHead><TableHead>Leads</TableHead><TableHead>Visitas realizadas</TableHead><TableHead>Fechamentos</TableHead><TableHead>Conversão</TableHead></TableRow></TableHeader><TableBody>{data.brokers.map((b) => { const assigned = leads.filter((l) => l.broker_id === b.id), closed = assigned.filter((l) => isWon(l, data.pipelines)); return <TableRow key={b.id}><TableCell>{String(b['name'])}</TableCell><TableCell>{assigned.length}</TableCell><TableCell>{visits.filter((a) => a['broker_id'] === b.id && a['status'] === 'Concluída').length}</TableCell><TableCell>{closed.length}</TableCell><TableCell>{assigned.length ? (closed.length / assigned.length * 100).toFixed(1) : 0}%</TableCell></TableRow>; })}</TableBody></Table></div></section></TabsContent>
    <TabsContent value="conversas"><AgentConversationsPanel /></TabsContent></Tabs>
  </div>;
}