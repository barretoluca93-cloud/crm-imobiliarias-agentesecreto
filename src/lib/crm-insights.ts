import { phoneLookupVariants } from "@/lib/field-rules";
import { crmIsoDate, type CrmLeadRow } from "@/lib/crm-constants";
import type { RecordRow } from "@/lib/operations";
export function normalizePhone(phone: string): string {
  // A forma mais longa inclui o nono dígito, para reconhecer o mesmo celular salvo sem ele.
  return phoneLookupVariants(phone).reduce((a, b) => (b.length > a.length ? b : a));
}
export function duplicateLeadIds(leads: readonly CrmLeadRow[]): Set<string> {
  const matches = new Map<string, string[]>();
  for (const lead of leads) {
    const phone = normalizePhone(lead.whatsapp);
    const email = lead.email.trim().toLowerCase();
    for (const key of [phone ? `p:${phone}` : "", email ? `e:${email}` : ""]) {
      const scopedKey = `${lead.workspace_id}:${key}`;
      if (key) matches.set(scopedKey, [...(matches.get(scopedKey) ?? []), lead.id]);
    }
  }
  return new Set([...matches.values()].filter((ids) => ids.length > 1).flat());
}
export function retentionCutoff(now: Date, months = 2): string {
  const year = now.getUTCFullYear(), month = now.getUTCMonth() - months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(now.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}
export function lastLeadActivity(lead: CrmLeadRow, activities: readonly RecordRow[]): string {
  const dates = [lead.updated_at.slice(0, 10), lead.ultimo_contato ?? lead.data_entrada];
  for (const activity of activities) {
    if (activity['lead_id'] === lead.id && activity['status'] === 'Concluída') dates.push(String(activity['completed_at'] ?? activity['updated_at']).slice(0, 10));
  }
  return dates.sort().at(-1) ?? lead.data_entrada;
}
export function isWon(lead: CrmLeadRow, pipelines: readonly RecordRow[]): boolean {
  const pipeline = pipelines.find((p) => p.id === lead.pipeline_id);
  return lead.etapa_funil === (pipeline?.['won_stage'] ?? "Venda concluída");
}
export function groupCounts(values: readonly string[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  values.forEach((value) => map.set(value || "Não informado", (map.get(value || "Não informado") ?? 0) + 1));
  return [...map].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}
export function goalAchievement(goal: RecordRow, leads: readonly CrmLeadRow[], activities: readonly RecordRow[], proposals: readonly RecordRow[], pipelines: readonly RecordRow[]): number {
  const broker = goal['broker_id'];
  const start = String(goal['starts_on']), end = String(goal['ends_on']);
  const inPeriod = (value: string) => { const date = crmIsoDate(value); return date >= start && date <= end; };
  const assigned = (id: unknown) => !broker || broker === id;
  if (goal['metric'] === 'Leads') return leads.filter((l) => assigned(l.broker_id) && inPeriod(l.data_entrada)).length;
  if (goal['metric'] === 'Visitas') return activities.filter((a) => assigned(a['broker_id']) && a['activity_type'] === 'Visita' && a['status'] === 'Concluída' && inPeriod(String(a['starts_at']))).length;
  if (goal['metric'] === 'Propostas') return proposals.filter((p) => assigned(p['broker_id']) && p['status'] !== 'Rascunho' && inPeriod(String(p['created_at']))).length;
  const won = leads.filter((l) => assigned(l.broker_id) && isWon(l, pipelines) && inPeriod(l.closed_at ?? l.updated_at));
  if (goal['metric'] === 'Valor vendido') return won.reduce((sum, l) => sum + (l.valor_proposta ?? 0), 0);
  return won.length;
}