import { z } from "zod";
import { cepField, creciField, emailField, formatPersonName, phoneField, ufField } from "@/lib/field-rules";
import type { Json } from "@/integrations/supabase/types";

export const TABLES = {
  imoveis: "crm_properties", corretores: "crm_brokers", funis: "crm_pipelines",
  atividades: "crm_activities", propostas: "crm_proposals", metas: "crm_goals",
  consentimentos: "crm_consents", solicitacoes: "crm_privacy_requests", webhooks: "crm_webhook_endpoints",
} as const;
export const resourceSchema = z.enum(["imoveis", "corretores", "funis", "atividades", "propostas", "metas", "consentimentos", "solicitacoes", "webhooks"]);
export type Resource = z.infer<typeof resourceSchema>;
export type RecordRow = { id: string; [key: string]: Json | undefined };
export type LookupRow = { id: string; label: string; inactive?: boolean };
export type Lookups = Record<"leads" | "properties" | "brokers", LookupRow[]>;
const short = z.string().trim().max(200);
const long = z.string().trim().max(10000).default("");
const id = z.union([z.string().uuid(), z.literal(""), z.null()]).transform((v) => v || null).optional().default(null);
const money = z.coerce.number().finite().min(0).max(1e12).default(0);
const number = z.coerce.number().int().min(0).max(1000).default(0);
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v, "Data inválida");
const timestamp = z.string().datetime({ offset: true });
const personName = short.min(1).transform(formatPersonName);
export const schemas = {
  imoveis: z.object({ code: short.min(1), title: short.min(1), property_type: z.enum(["Apartamento", "Casa", "Terreno", "Comercial", "Rural", "Outro"]), purpose: z.enum(["Venda", "Locação", "Venda e locação", "Captação"]), sale_price: money, rental_price: money, address: short.default(""), neighborhood: short.default(""), city: short.transform(formatPersonName).default(""), state: ufField.default(""), postal_code: cepField.default(""), latitude: z.coerce.number().min(-90).max(90).nullable().optional(), longitude: z.coerce.number().min(-180).max(180).nullable().optional(), bedrooms: number, suites: number, bathrooms: number, parking_spaces: number, area: money, features: long, description: long, status: z.enum(["Disponível", "Reservado", "Vendido", "Alugado"]) }),
  corretores: z.object({ name: personName, email: emailField.default(""), phone: phoneField.default(""), creci: creciField.default(""), job_title: z.enum(["Corretor", "Gestor"]), user_id: id, active: z.boolean().default(true), auto_assign: z.boolean().default(true) }),
  funis: z.object({ name: short.min(1), purpose: z.enum(["Venda", "Locação", "Captação"]), stages: z.array(short.min(1)).min(2).max(30), won_stage: short.min(1), lost_stage: short.min(1) }),
  atividades: z.object({ title: short.min(1), activity_type: z.enum(["Visita", "Reunião", "Ligação", "Mensagem", "E-mail", "Follow-up", "Tarefa"]), lead_id: id, property_id: id, broker_id: id, starts_at: timestamp, ends_at: z.union([timestamp, z.null()]).optional().default(null), status: z.enum(["Pendente", "Concluída", "Cancelada"]), notes: long }),
  propostas: z.object({ title: short.min(1), lead_id: z.string().uuid(), property_id: z.string().uuid(), broker_id: id, offered_value: money, payment_terms: long, valid_until: dateSchema, status: z.enum(["Rascunho", "Enviada", "Em negociação", "Aprovada", "Recusada", "Expirada"]), decision_notes: long }),
  metas: z.object({ title: short.min(1), broker_id: id, metric: z.enum(["Leads", "Visitas", "Propostas", "Vendas", "Valor vendido"]), target: z.coerce.number().finite().positive().max(1e12), starts_on: dateSchema, ends_on: dateSchema }),
  consentimentos: z.object({ lead_id: z.string().uuid(), purpose: short.min(1), legal_basis: z.enum(["Consentimento", "Execução de contrato", "Obrigação legal", "Legítimo interesse"]), status: z.enum(["Concedido", "Revogado"]), evidence: long.pipe(z.string().min(1)) }),
  solicitacoes: z.object({ lead_id: id, request_type: z.enum(["Acesso", "Correção", "Portabilidade", "Exclusão", "Revogação de consentimento"]), status: z.enum(["Pendente", "Em análise", "Concluída", "Recusada"]), details: long, resolution: long, received_on: dateSchema, due_on: z.union([dateSchema, z.null()]).optional().default(null) }),
  webhooks: z.object({ name: short.min(1), url: z.string().url().max(2048).refine(isPublicWebhookUrl, "Use uma URL HTTPS pública, sem credenciais ou portas alternativas."), events: z.array(z.enum(["lead.created", "lead.updated", "lead.deleted", "property.created", "property.updated", "property.deleted", "proposal.created", "proposal.updated", "proposal.deleted", "activity.created", "activity.updated", "activity.deleted"])).min(1).max(12), active: z.boolean().default(true) }),
};
export function isPublicWebhookUrl(value: string) {
  try {
    const u = new URL(value);
    const h = u.hostname.toLowerCase();
    const approvedHost = h === "webhook.site" || h === "hooks.zapier.com" || h.endsWith(".n8n.cloud") || /^hook\.[a-z0-9-]+\.make\.com$/.test(h) || h === "hook.make.com";
    return approvedHost && u.protocol === "https:" && !u.username && !u.password && (!u.port || u.port === "443") && !u.hash;
  } catch { return false; }
}
const FORMATTED_FIELDS: Partial<Record<Resource, Record<string, z.ZodType>>> = {
  imoveis: { state: ufField, postal_code: cepField },
  corretores: { email: emailField, phone: phoneField, creci: creciField },
};
/** Com `existing`, um dado antigo fora do padrão é mantido enquanto não for alterado. */
export function parsePayload(resource: Resource, raw: unknown, existing?: Record<string, unknown>): Record<string, Json> {
  const input = existing ? { ...(raw as Record<string, unknown>) } : raw;
  const kept: Record<string, unknown> = {};
  if (existing) {
    const fields = input as Record<string, unknown>;
    for (const [key, field] of Object.entries(FORMATTED_FIELDS[resource] ?? {})) {
      if (typeof fields[key] !== "string" || fields[key] !== existing[key] || field.safeParse(fields[key]).success) continue;
      kept[key] = fields[key];
      fields[key] = "";
    }
  }
  const result = { ...schemas[resource].parse(input), ...kept };
  if (resource === "funis") {
    const p = schemas.funis.parse(result);
    if (new Set(p.stages).size !== p.stages.length || !p.stages.includes(p.won_stage) || !p.stages.includes(p.lost_stage) || p.won_stage === p.lost_stage) throw new Error("As etapas devem ser únicas e incluir as etapas distintas de ganho e perda.");
  }
  if (resource === "atividades") {
    const p = schemas.atividades.parse(result);
    if (p.ends_at && p.ends_at <= p.starts_at) throw new Error("O término deve ser após o início.");
  }
  if (resource === "metas") {
    const p = schemas.metas.parse(result);
    if (p.ends_on < p.starts_on) throw new Error("O fim da meta deve ser após o início.");
  }
  return result as unknown as Record<string, Json>;
}
export function text(row: RecordRow, key: string): string {
  const value = row[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
export interface FieldDefinition { key: string; label: string; type?: "text" | "number" | "date" | "datetime-local" | "textarea" | "select" | "checkbox" | "stages" | "events"; options?: string[]; lookup?: keyof Lookups; required?: boolean; default?: string | boolean; }
export interface ResourceDefinition { title: string; singular: string; ownerOnly?: boolean; fields: FieldDefinition[]; columns: string[]; }
const relation = (key: string, label: string, lookup: keyof Lookups, required = false): FieldDefinition => ({ key, label, lookup, type: "select", required });
export const DEFINITIONS: Record<Resource, ResourceDefinition> = {
  imoveis: { title: "Imóveis", singular: "imóvel", columns: ["code", "title", "property_type", "city", "sale_price", "rental_price", "status"], fields: [
    { key: "code", label: "Código do imóvel", required: true }, { key: "title", label: "Nome do imóvel", required: true },
    { key: "property_type", label: "Tipo", type: "select", options: ["Apartamento", "Casa", "Terreno", "Comercial", "Rural", "Outro"], default: "Apartamento" },
    { key: "purpose", label: "Finalidade", type: "select", options: ["Venda", "Locação", "Venda e locação", "Captação"], default: "Venda" },
    { key: "sale_price", label: "Valor de venda (R$)", type: "number", default: "0" }, { key: "rental_price", label: "Aluguel mensal (R$)", type: "number", default: "0" },
    { key: "status", label: "Disponibilidade", type: "select", options: ["Disponível", "Reservado", "Vendido", "Alugado"], default: "Disponível" },
    { key: "address", label: "Endereço" }, { key: "neighborhood", label: "Bairro" }, { key: "city", label: "Cidade" }, { key: "state", label: "UF" }, { key: "postal_code", label: "CEP" },
    { key: "latitude", label: "Latitude", type: "number" }, { key: "longitude", label: "Longitude", type: "number" },
    { key: "bedrooms", label: "Quartos", type: "number", default: "0" }, { key: "suites", label: "Suítes", type: "number", default: "0" }, { key: "bathrooms", label: "Banheiros", type: "number", default: "0" }, { key: "parking_spaces", label: "Vagas", type: "number", default: "0" }, { key: "area", label: "Área (m²)", type: "number", default: "0" }, { key: "features", label: "Características", type: "textarea" }, { key: "description", label: "Descrição", type: "textarea" },
  ] },
  corretores: { title: "Corretores & Gestores", singular: "corretor", ownerOnly: true, columns: ["name", "job_title", "email", "creci", "active", "auto_assign"], fields: [{ key: "name", label: "Nome", required: true }, { key: "email", label: "E-mail" }, { key: "phone", label: "Telefone" }, { key: "creci", label: "CRECI" }, { key: "job_title", label: "Cargo", type: "select", options: ["Corretor", "Gestor"], default: "Corretor" }, { key: "user_id", label: "ID do usuário (opcional)" }, { key: "active", label: "Ativo", type: "checkbox", default: true }, { key: "auto_assign", label: "Participa da distribuição automática", type: "checkbox", default: true }] },
  funis: { title: "Funis Comerciais", singular: "funil", columns: ["name", "purpose", "won_stage", "lost_stage"], fields: [{ key: "name", label: "Nome do funil", required: true }, { key: "purpose", label: "Operação", type: "select", options: ["Venda", "Locação", "Captação"], default: "Venda" }, { key: "stages", label: "Etapas (uma por linha, em ordem)", type: "stages", required: true, default: "Novo lead\nPrimeiro contato\nQualificado\nImóveis apresentados\nVisita agendada\nVisita realizada\nProposta enviada\nDocumentação\nFechado\nPerdido" }, { key: "won_stage", label: "Etapa de ganho", required: true, default: "Fechado" }, { key: "lost_stage", label: "Etapa de perda", required: true, default: "Perdido" }] },
  atividades: { title: "Agenda & Atividades", singular: "atividade", columns: ["title", "activity_type", "starts_at", "lead_id", "broker_id", "status"], fields: [{ key: "title", label: "Título", required: true }, { key: "activity_type", label: "Tipo de atividade", type: "select", options: ["Visita", "Reunião", "Ligação", "Mensagem", "E-mail", "Follow-up", "Tarefa"], default: "Tarefa" }, relation("lead_id", "Cliente", "leads"), relation("property_id", "Imóvel", "properties"), relation("broker_id", "Corretor responsável", "brokers"), { key: "starts_at", label: "Início", type: "datetime-local", required: true }, { key: "ends_at", label: "Término", type: "datetime-local" }, { key: "status", label: "Status", type: "select", options: ["Pendente", "Concluída", "Cancelada"], default: "Pendente" }, { key: "notes", label: "Anotações / feedback", type: "textarea" }] },
  propostas: { title: "Propostas & Negociações", singular: "proposta", columns: ["title", "lead_id", "property_id", "offered_value", "valid_until", "status"], fields: [{ key: "title", label: "Título da proposta", required: true }, relation("lead_id", "Cliente interessado", "leads", true), relation("property_id", "Imóvel", "properties", true), relation("broker_id", "Corretor responsável", "brokers"), { key: "offered_value", label: "Valor ofertado (R$)", type: "number", required: true }, { key: "payment_terms", label: "Condições de pagamento", type: "textarea" }, { key: "valid_until", label: "Validade", type: "date", required: true }, { key: "status", label: "Status", type: "select", options: ["Rascunho", "Enviada", "Em negociação", "Aprovada", "Recusada", "Expirada"], default: "Rascunho" }, { key: "decision_notes", label: "Aprovação / recusa / observações", type: "textarea" }] },
  metas: { title: "Metas da Equipe", singular: "meta", ownerOnly: true, columns: ["title", "broker_id", "metric", "target", "starts_on", "ends_on"], fields: [{ key: "title", label: "Nome da meta", required: true }, relation("broker_id", "Corretor (vazio = coletiva)", "brokers"), { key: "metric", label: "Indicador", type: "select", options: ["Leads", "Visitas", "Propostas", "Vendas", "Valor vendido"], default: "Vendas" }, { key: "target", label: "Objetivo", type: "number", required: true }, { key: "starts_on", label: "Início do período", type: "date", required: true }, { key: "ends_on", label: "Fim do período", type: "date", required: true }] },
  consentimentos: { title: "Consentimentos", singular: "consentimento", ownerOnly: true, columns: ["lead_id", "purpose", "legal_basis", "status", "recorded_at"], fields: [relation("lead_id", "Lead", "leads", true), { key: "purpose", label: "Finalidade do tratamento", required: true }, { key: "legal_basis", label: "Base legal", type: "select", options: ["Consentimento", "Execução de contrato", "Obrigação legal", "Legítimo interesse"], default: "Consentimento" }, { key: "status", label: "Situação", type: "select", options: ["Concedido", "Revogado"], default: "Concedido" }, { key: "evidence", label: "Evidência / origem / versão do consentimento", type: "textarea", required: true }] },
  solicitacoes: { title: "Solicitações dos Titulares", singular: "solicitação", ownerOnly: true, columns: ["lead_id", "request_type", "received_on", "due_on", "status"], fields: [relation("lead_id", "Lead", "leads"), { key: "request_type", label: "Solicitação", type: "select", options: ["Acesso", "Correção", "Portabilidade", "Exclusão", "Revogação de consentimento"], default: "Acesso" }, { key: "status", label: "Status", type: "select", options: ["Pendente", "Em análise", "Concluída", "Recusada"], default: "Pendente" }, { key: "received_on", label: "Data do recebimento", type: "date", required: true }, { key: "due_on", label: "Prazo de resposta", type: "date" }, { key: "details", label: "Pedido / comprovação de identidade", type: "textarea" }, { key: "resolution", label: "Resposta / resolução", type: "textarea" }] },
  webhooks: { title: "Webhooks", singular: "webhook", ownerOnly: true, columns: ["name", "url", "events", "active"], fields: [{ key: "name", label: "Nome", required: true }, { key: "url", label: "URL HTTPS (n8n Cloud, Make, Zapier ou webhook.site)", required: true }, { key: "events", label: "Eventos", type: "events", required: true, default: "lead.created\nlead.updated" }, { key: "active", label: "Ativo", type: "checkbox", default: true }] },
};