import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { conversationSchema, conversationFilters } from "@/lib/agent-conversations";
const workspace = z.object({ workspaceId: z.string().uuid() });
const record = workspace.extend({ id: z.string().uuid() });
export const listAgentConversationsFn = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator((v) => workspace.extend(conversationFilters.shape).parse(v)).handler(async ({ data, context }) => {
  const { requireConversationAccess, listConversations } = await import("@/lib/agent-conversations.server");
  const access = await requireConversationAccess(context.supabase, data.workspaceId);
  return { ...await listConversations(context.supabase, data.workspaceId, data, "sheet"), access };
});
export const getAgentConversationFn = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator((v) => record.parse(v)).handler(async ({ data, context }) => {
  const { requireConversationAccess, getConversation } = await import("@/lib/agent-conversations.server");
  await requireConversationAccess(context.supabase, data.workspaceId);
  return getConversation(context.supabase, data.workspaceId, data.id);
});
export const saveAgentConversationFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v) => workspace.extend({ id: z.string().uuid().optional(), payload: conversationSchema }).parse(v)).handler(async ({ data, context }) => {
  const { requireConversationAccess, saveConversation } = await import("@/lib/agent-conversations.server");
  await requireConversationAccess(context.supabase, data.workspaceId, "write");
  try { return await saveConversation(context.supabase, data.workspaceId, data.payload, data.id); }
  catch { throw new Error("Não foi possível salvar. Confira o lead e use um identificador externo exclusivo."); }
});
export const deleteAgentConversationFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v) => record.parse(v)).handler(async ({ data, context }) => {
  const { requireConversationAccess, deleteConversation } = await import("@/lib/agent-conversations.server");
  await requireConversationAccess(context.supabase, data.workspaceId, "delete");
  try { return await deleteConversation(context.supabase, data.workspaceId, data.id); }
  catch { throw new Error("Não foi possível excluir a conversa."); }
});
export const exportAgentConversationsFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v) => workspace.extend(conversationFilters.omit({ limit: true, offset: true }).shape).parse(v)).handler(async ({ data, context }) => {
  const { requireConversationAccess, exportConversations } = await import("@/lib/agent-conversations.server");
  await requireConversationAccess(context.supabase, data.workspaceId);
  try { return await exportConversations(context.supabase, data.workspaceId, data); }
  catch { throw new Error("Não foi possível exportar as conversas."); }
});
