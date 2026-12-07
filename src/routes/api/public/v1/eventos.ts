import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
export const Route = createFileRoute('/api/public/v1/eventos')({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import('@/lib/api-auth.server'); return apiOptionsResponse(); },
  GET: async ({ request }) => {
    const { authenticateApiRequest, apiJson } = await import('@/lib/api-auth.server');
    const auth = await authenticateApiRequest(request); if (!auth.ok) return auth.response;
    const { paginationSchema } = await import('@/lib/operations-api.server');
    const raw = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = paginationSchema.extend({ since: z.string().datetime({ offset: true }).optional() }).safeParse(raw);
    if (!parsed.success) return apiJson({ error: 'Filtros inválidos', details: parsed.error.flatten() }, 400);
    const { limit, offset, since } = parsed.data;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    let query = supabaseAdmin.from('crm_audit_events').select('id,entity,record_id,operation,created_at', { count: 'exact' }).eq('workspace_id', auth.workspaceId).order('created_at').order('id').range(offset, offset + limit - 1);
    if (since) query = query.gte('created_at', since);
    const { data, count, error } = await query;
    if (error) return apiJson({ error: error.message }, 500);
    return apiJson({ count: data?.length ?? 0, total: count ?? 0, limit, offset, data });
  },
} } });