import { createFileRoute } from "@tanstack/react-router";
import { duplicateLeadIds } from "@/lib/crm-insights";
import type { CrmLeadRow } from "@/lib/crm-constants";
export const Route = createFileRoute('/api/public/v1/duplicados')({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import('@/lib/api-auth.server'); return apiOptionsResponse(); },
  GET: async ({ request }) => {
    const { authenticateApiRequest, apiJson } = await import('@/lib/api-auth.server'); const auth = await authenticateApiRequest(request); if (!auth.ok) return auth.response;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const leads: CrmLeadRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabaseAdmin.from('crm_leads').select('*').eq('workspace_id',auth.workspaceId).order('id').range(offset,offset+999);
      if (error) return apiJson({error:error.message},500);
      leads.push(...(data ?? []) as CrmLeadRow[]); if ((data?.length ?? 0) < 1000) break;
    }
    const ids = duplicateLeadIds(leads); const data = leads.filter((l) => ids.has(l.id));
    const url = new URL(request.url); const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit')) || 50)); const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
    return apiJson({ total: data.length, count: data.slice(offset,offset+limit).length, limit, offset, data: data.slice(offset,offset+limit) });
  },
} } });