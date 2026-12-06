import { createFileRoute } from "@tanstack/react-router";
import { computeDashboardMetrics, DEFAULT_LISTS, enrichLead, type CrmLeadRow } from "@/lib/crm-constants";

export const Route = createFileRoute("/api/public/v1/painel")({
  server: {
    handlers: {
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, ensureOwnerDefaultsServer } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        await ensureOwnerDefaultsServer(auth.ownerId);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const [{ data: leads, error: leadsErr }, { data: stages }] = await Promise.all([
          supabaseAdmin.from("crm_leads").select("*").eq("owner_id", auth.ownerId).limit(1000),
          supabaseAdmin
            .from("crm_list_options")
            .select("label")
            .eq("owner_id", auth.ownerId)
            .eq("category", "etapa_funil")
            .order("sort_order", { ascending: true }),
        ]);
        if (leadsErr) return apiJson({ error: leadsErr.message }, 500);

        const stageLabels = stages?.length ? stages.map((s) => s.label) : [...DEFAULT_LISTS.etapa_funil];
        const enriched = ((leads ?? []) as CrmLeadRow[]).map((row) => enrichLead(row));
        const metrics = computeDashboardMetrics(enriched, stageLabels);

        return apiJson({ data: metrics });
      },
    },
  },
});