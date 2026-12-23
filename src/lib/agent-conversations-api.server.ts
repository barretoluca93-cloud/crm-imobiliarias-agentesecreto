import { z } from "zod";
import { API_CORS_HEADERS, apiJson, authenticateApiRequest } from "@/lib/api-auth.server";
import { recordsToCsv } from "@/lib/export-data";
import { readAllPages } from "@/lib/paginated-reads.server";
import { classifyOperationApiError } from "@/lib/api-errors";
import { conversationFilters, conversationsToSheet } from "@/lib/agent-conversations";
import { ConversationError, requireConversationPlan, listConversations, exportConversations, getConversation, saveConversation, deleteConversation } from "@/lib/agent-conversations.server";
export async function agentConversationsApi(request: Request, id?: string) {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return auth.response;
  try {
    if (id) z.string().uuid().parse(id);
    if (request.method !== "DELETE") await requireConversationPlan(auth.db, auth.workspaceId);
    if (request.method === "GET") {
      if (id) return apiJson({ data: await getConversation(auth.db, auth.workspaceId, id) });
      const params = Object.fromEntries(new URL(request.url).searchParams);
      if (params["formato"] === "csv") {
        const { limit: _limit, offset: _offset, ...exportFilters } = conversationFilters.parse(params);
        const result = await exportConversations(auth.db, auth.workspaceId, exportFilters);
        const leadIds = [...new Set(result.rows.map((r) => r.lead_id))];
        // Look names up in small batches: a single filter with every ID can exceed the URL size limit.
        const leads: { id: string; code: string | null; nome: string }[] = [];
        for (let i = 0; i < leadIds.length; i += 150) {
          const batch = leadIds.slice(i, i + 150);
          leads.push(...await readAllPages((from, to) => auth.db.from("crm_leads").select("id,code,nome").eq("workspace_id", auth.workspaceId).in("id", batch).order("id").range(from, to)));
        }
        const names = new Map(leads.map((l) => [l.id, `${l.code ? `${l.code} — ` : ""}${l.nome}`]));
        return new Response(recordsToCsv(conversationsToSheet(result.rows, (leadId) => names.get(leadId) ?? leadId)), {
          headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="conversas-do-agente.csv"', ...(result.truncated ? { "X-Truncated": "true" } : {}), ...API_CORS_HEADERS },
        });
      }
      const filters = conversationFilters.parse(params);
      const result = await listConversations(auth.db, auth.workspaceId, filters);
      return apiJson({ data: result.rows, count: result.rows.length, total: result.total, limit: result.limit, offset: result.offset, has_more: result.has_more });
    }
    if (request.method === "DELETE" && id) return apiJson(await deleteConversation(auth.db, auth.workspaceId, id));
    if (request.method === "POST" || (request.method === "PATCH" && id)) return apiJson({ data: await saveConversation(auth.db, auth.workspaceId, await request.json(), id) }, id ? 200 : 201);
    return apiJson({ error: "Operação inválida" }, 405);
  } catch (error) {
    if (error instanceof ConversationError) return apiJson({ error: error.message }, error.status);
    const result = classifyOperationApiError(error);
    return apiJson({ error: result.message }, result.status);
  }
}
