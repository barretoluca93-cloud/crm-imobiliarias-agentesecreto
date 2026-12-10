import { z } from "zod";
import { resourceSchema } from "@/lib/operations";
import { readRecords, mutateRecord } from "@/lib/operations.server";
import { apiJson, authenticateApiRequest } from "@/lib/api-auth.server";
import { classifyOperationApiError } from "@/lib/api-errors";
export const paginationSchema = z.object({ limit: z.coerce.number().int().min(1).max(1000).default(50), offset: z.coerce.number().int().min(0).max(1e8).default(0) });
export async function operationApi(request: Request, resourceName: string, id?: string) {
  const auth = await authenticateApiRequest(request); if (!auth.ok) return auth.response;
  const resourceResult = resourceSchema.safeParse(resourceName); if (!resourceResult.success) return apiJson({ error: "Recurso não encontrado" }, 404);
  const resource = resourceResult.data;
  if (id && !z.string().uuid().safeParse(id).success) return apiJson({ error: "Use o UUID do registro" }, 400);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  try {
    if (request.method === 'GET') {
      if (id) {
        const { TABLES } = await import('@/lib/operations');
        const { data, error } = await supabaseAdmin.from(TABLES[resource]).select('*').eq('workspace_id', auth.workspaceId).eq('id', id).maybeSingle();
        if (error) throw error;
        return data ? apiJson({ data }) : apiJson({ error: 'Registro não encontrado' }, 404);
      }
      const url = new URL(request.url);
      const p = paginationSchema.parse({ limit: url.searchParams.get('limit') ?? 50, offset: url.searchParams.get('offset') ?? 0 });
      const options: Parameters<typeof readRecords>[3] = { page: p.offset / p.limit + 1, limit: p.limit };
      const raw = Object.fromEntries(url.searchParams);
      const filters = z.object({ search: z.string().max(200).optional(), status: z.string().max(60).optional(), type: z.string().max(60).optional(), purpose: z.string().max(60).optional(), city: z.string().max(200).optional(), minPrice: z.coerce.number().nonnegative().optional(), maxPrice: z.coerce.number().nonnegative().optional(), bedrooms: z.coerce.number().int().nonnegative().optional() }).parse(raw);
      const result = await readRecords(supabaseAdmin, auth.workspaceId, resource, { ...options, ...filters });
      return apiJson({ count: result.rows.length, total: result.total, limit: p.limit, offset: p.offset, has_more: p.offset + result.rows.length < result.total, data: result.rows });
    }
    if (request.method === 'POST' && id) return apiJson({ error: 'Use PATCH para atualizar' }, 405);
    if (request.method !== 'POST' && !id) return apiJson({ error: 'Informe o identificador' }, 400);
    const action = request.method === 'DELETE' ? 'delete' : request.method === 'POST' ? 'create' : 'update';
    const raw = action === 'delete' ? {} : await request.json();
    const record = await mutateRecord(supabaseAdmin, auth.workspaceId, resource, action, id ?? null, raw);
    const { startPendingDeliveries } = await import('@/lib/webhooks.server');
    await startPendingDeliveries(auth.workspaceId, record.id);
    return apiJson(action === 'delete' ? { deleted: true, id: record.id } : { data: record }, action === 'create' ? 201 : 200);
  } catch (error) {
    const result = classifyOperationApiError(error);
    return apiJson({ error: result.message }, result.status);
  }
}