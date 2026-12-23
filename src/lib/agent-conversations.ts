import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const CONVERSATION_STATUSES = ["Pendente", "Resolvida", "Encaminhada"] as const;
// Fields without defaults: a PATCH must change only what the caller sent, so
// defaults are applied on creation only.
const conversationFields = {
  lead_id: z.string().uuid(),
  agent_name: z.string().trim().min(1).max(120),
  external_id: z.string().trim().min(1).max(200).nullable(),
  occurred_at: z.string().datetime({ offset: true }),
  channel: z.string().trim().max(100),
  conversation: z.string().trim().min(1).max(100000),
  summary: z.string().trim().max(5000),
  initial_sentiment: z.string().trim().min(1).max(100),
  final_sentiment: z.string().trim().min(1).max(100),
  improvement_tips: z.string().trim().max(10000),
  resolution: z.string().trim().max(5000),
  status: z.enum(CONVERSATION_STATUSES),
};
export const conversationSchema = z.object({
  ...conversationFields,
  external_id: conversationFields.external_id.default(null),
  channel: conversationFields.channel.default(""),
  summary: conversationFields.summary.default(""),
  initial_sentiment: conversationFields.initial_sentiment.default("Não informado"),
  final_sentiment: conversationFields.final_sentiment.default("Não informado"),
  improvement_tips: conversationFields.improvement_tips.default(""),
  resolution: conversationFields.resolution.default(""),
  status: conversationFields.status.default("Pendente"),
}).strict();
export const conversationPatchSchema = z.object(conversationFields).strict().partial().refine((v) => Object.keys(v).length > 0, "Informe uma alteração.");
export const conversationFilters = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).max(10000000).default(0),
  search: z.string().max(200).default(""),
  status: z.enum(CONVERSATION_STATUSES).optional(),
  lead_id: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type ConversationInput = z.infer<typeof conversationSchema>;
export type AgentConversation = Database["public"]["Tables"]["crm_agent_conversations"]["Row"];
export type ConversationSummary = Omit<AgentConversation, "conversation" | "improvement_tips" | "resolution">;
/** Linha da planilha no app: tudo menos o texto completo da conversa. */
export type ConversationSheetRow = Omit<AgentConversation, "conversation">;
export function conversationPermissions(role: string | null) {
  return { canRead: ["owner", "editor", "viewer"].includes(role ?? ""), canEdit: role === "owner" || role === "editor", canDelete: role === "owner" };
}

const sheetDate = (value: string) => new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
/** Linhas da planilha exportada, com cabeçalhos em português e o texto completo. */
export function conversationsToSheet(rows: readonly AgentConversation[], leadName: (id: string) => string) {
  return rows.map((r) => ({
    "Data": sheetDate(r.occurred_at),
    "Lead": leadName(r.lead_id),
    "Agente": r.agent_name,
    "Canal": r.channel,
    "ID externo": r.external_id ?? "",
    "Resumo": r.summary,
    "Sentimento inicial": r.initial_sentiment,
    "Sentimento final": r.final_sentiment,
    "Dicas de melhoria": r.improvement_tips,
    "Resolução": r.resolution,
    "Status": r.status,
    "Conversa completa": r.conversation,
    "ID da conversa": r.id,
    "ID do lead": r.lead_id,
  }));
}
