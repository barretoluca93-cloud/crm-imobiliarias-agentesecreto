import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { conversationSchema, conversationPatchSchema, conversationPermissions, type ConversationSummary, type AgentConversation } from "@/lib/agent-conversations";

export class ConversationError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function requireConversationPlan(db: SupabaseClient<Database>, workspaceId: string) {
  const { data, error } = await db.rpc("crm_agent_reports_allowed", { _workspace_id: workspaceId });
  if (error || !data) throw new ConversationError("Conversas não disponíveis. Confira seu acesso e o plano em Planos.", 403);
}
export async function requireConversationAccess(db: SupabaseClient<Database>, workspaceId: string, action = "read") {
  const { data: role, error } = await db.rpc("crm_workspace_role", { _workspace_id: workspaceId });
  const access = conversationPermissions(role);
  if (error || !access.canRead || (action === "write" && !access.canEdit) || (action === "delete" && !access.canDelete)) throw new ConversationError("Sem permissão para esta operação.", 403);
  // Deletion remains available to owners after a downgrade, for privacy requests.
  if (action !== "delete") await requireConversationPlan(db, workspaceId);
  return access;
}
const summaryColumns = "id,workspace_id,lead_id,agent_name,external_id,occurred_at,channel,summary,initial_sentiment,final_sentiment,status,created_at,updated_at";
/** Colunas da planilha no app: tudo menos o texto completo da conversa. */
const sheetColumns = `${summaryColumns},improvement_tips,resolution`;
export const CONVERSATION_COLUMN_SETS = { summary: summaryColumns, sheet: sheetColumns, full: "*" } as const;
export type ConversationColumnSet = keyof typeof CONVERSATION_COLUMN_SETS;
export const CONVERSATION_EXPORT_MAX = 10000;
export async function listConversations(db: SupabaseClient<Database>, workspaceId: string, filters: { limit: number; offset: number; search: string; status?: string | undefined; lead_id?: string | undefined; from?: string | undefined; to?: string | undefined }, columns: ConversationColumnSet = "summary") {
  const rows: ConversationSummary[] = [];
  let total = 0;
  while (rows.length < filters.limit) {
    let q = db.from("crm_agent_conversations").select(CONVERSATION_COLUMN_SETS[columns], { count: "exact" }).eq("workspace_id", workspaceId).order("occurred_at", { ascending: false }).order("id").range(filters.offset + rows.length, filters.offset + filters.limit - 1);
    if (filters.status) q = q.eq("status", filters.status);
    if (filters.lead_id) q = q.eq("lead_id", filters.lead_id);
    if (filters.from) q = q.gte("occurred_at", `${filters.from}T00:00:00-03:00`);
    if (filters.to) q = q.lte("occurred_at", `${filters.to}T23:59:59.999-03:00`);
    const clean = filters.search.replace(/[,()%."\\]/g, " ").trim();
    if (clean) q = q.or(`agent_name.ilike.%${clean}%,summary.ilike.%${clean}%,external_id.ilike.%${clean}%`);
    const { data, count, error } = await q;
    if (error) throw error;
    total = count ?? 0;
    rows.push(...((data ?? []) as unknown as ConversationSummary[]));
    if (!data?.length || filters.offset + rows.length >= total) break;
  }
  return { rows, total, limit: filters.limit, offset: filters.offset, has_more: filters.offset + rows.length < total };
}
export async function getConversation(db: SupabaseClient<Database>, workspaceId: string, id: string) {
  const { data, error } = await db.from("crm_agent_conversations").select("*").eq("workspace_id", workspaceId).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new ConversationError("Conversa não encontrada.", 404);
  return data;
}
export async function saveConversation(db: SupabaseClient<Database>, workspaceId: string, raw: unknown, id?: string) {
  const payload = id ? conversationPatchSchema.parse(raw) : conversationSchema.parse(raw);
  const q = id ? db.from("crm_agent_conversations").update(payload as Database["public"]["Tables"]["crm_agent_conversations"]["Update"]).eq("workspace_id", workspaceId).eq("id", id) : db.from("crm_agent_conversations").insert({ ...conversationSchema.parse(payload), workspace_id: workspaceId });
  const { data, error } = await q.select("*").maybeSingle();
  if (error) throw error;
  if (!data) throw new ConversationError("Conversa não encontrada.", 404);
  return data;
}
export async function deleteConversation(db: SupabaseClient<Database>, workspaceId: string, id: string) {
  const { data, error } = await db.from("crm_agent_conversations").delete().eq("workspace_id", workspaceId).eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new ConversationError("Conversa não encontrada.", 404);
  return { deleted: true, id };
}

/** Todas as conversas dos filtros, com o texto completo, para exportar em planilha. */
export async function exportConversations(db: SupabaseClient<Database>, workspaceId: string, filters: { search: string; status?: string | undefined; lead_id?: string | undefined; from?: string | undefined; to?: string | undefined }) {
  const rows: AgentConversation[] = [];
  for (let offset = 0; offset < CONVERSATION_EXPORT_MAX; offset += 1000) {
    const page = await listConversations(db, workspaceId, { ...filters, limit: 1000, offset }, "full");
    rows.push(...(page.rows as unknown as AgentConversation[]));
    if (!page.has_more) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}
