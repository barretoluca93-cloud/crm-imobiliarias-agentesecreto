import { createFileRoute } from "@tanstack/react-router";
import { computeDashboardMetrics, DEFAULT_LISTS, enrichLead, todayIsoDate, type CrmLeadRow } from "@/lib/crm-constants";

export const Route = createFileRoute("/api/public/v1/painel")({
  server: {
    handlers: {
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const supabaseAdmin = auth.db;

        const { data: stages } = await supabaseAdmin
            .from("crm_list_options")
            .select("label")
            .eq("workspace_id", auth.workspaceId)
            .eq("category", "etapa_funil")
            .order("sort_order", { ascending: true }).limit(500);
        const leads: CrmLeadRow[] = [];
        for (let offset = 0; ; offset += 1000) {
          const res = await supabaseAdmin.from("crm_leads").select("*").eq("workspace_id", auth.workspaceId)
            .order("seq_num", { ascending: false }).range(offset, offset + 999);
          if (res.error) return apiJson({ error: "Não foi possível carregar o painel" }, 500);
          const page = res.data ?? [];
          leads.push(...page as CrmLeadRow[]);
          if (page.length < 1000) break;
        }

        const stageLabels = stages?.length ? stages.map((s) => s.label) : [...DEFAULT_LISTS.etapa_funil];
        const { loadPipelineOutcomes } = await import("@/lib/pipeline-outcomes.server");
        const pipelines = await loadPipelineOutcomes(supabaseAdmin, auth.workspaceId);
        const today = todayIsoDate();
        const enriched = ((leads ?? []) as CrmLeadRow[]).map((row) => enrichLead(row, today, pipelines));
        const metrics = computeDashboardMetrics(enriched, stageLabels, pipelines);

        return apiJson({ data: metrics });
      },
    },
  },
});