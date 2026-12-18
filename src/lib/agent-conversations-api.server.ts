import { z } from "zod";
import { apiJson, authenticateApiRequest } from "@/lib/api-auth.server";
import { classifyOperationApiError } from "@/lib/api-errors";
import { conversationFilters } from "@/lib/agent-conversations";
import { ConversationError, requireConversationPlan, listConversations, getConversation, saveConversation, deleteConversation } from "@/lib/agent-conversations.server";
export async function agentConversationsApi(request: Request, id?: string) {
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return auth.response;
  try {
    if (id) z.string().uuid().parse(id);
    if (request.method !== "DELETE") await requireConversationPlan(auth.db, auth.workspaceId);
    if (request.method === "GET") {
      if (id) return apiJson({ data: await getConversation(auth.db, auth.workspaceId, id) });
      const filters = conversationFilters.parse(Object.fromEntries(new URL(request.url).searchParams));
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
