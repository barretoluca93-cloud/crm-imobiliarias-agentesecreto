import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { enrichLead, todayIsoDate, type CrmLeadRow } from "@/lib/crm-constants";
import { leadInputSchema, toLeadInsert } from "@/lib/crm-schemas";
import { phoneLookupVariants, phoneSearchDigits } from "@/lib/field-rules";

export const Route = createFileRoute("/api/public/v1/leads")({
  server: {
    handlers: {
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, isUuid } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const supabaseAdmin = auth.db;
        const url = new URL(request.url);
        const etapa = url.searchParams.get("etapa")?.trim();
        const temperatura = url.searchParams.get("temperatura")?.trim();
        const alerta = url.searchParams.get("alerta")?.trim();
        const search = url.searchParams.get("search")?.trim().toLowerCase();
        const phone = url.searchParams.get("telefone") ?? url.searchParams.get("phone");
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 500) || 500, 1), 1000);
        const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

        let query = supabaseAdmin
          .from("crm_leads")
          .select("*", { count: "exact" })
          .eq("workspace_id", auth.workspaceId)
          .order("seq_num", { ascending: false })
          .range(offset, offset + limit - 1);

        if (etapa) query = query.eq("etapa_funil", etapa);
        if (temperatura) query = query.eq("temperatura", temperatura);
        if (phone) query = query.in("phone_normalized", phoneLookupVariants(phone));
        const pipelineId = url.searchParams.get("pipeline_id"), brokerId = url.searchParams.get("broker_id"), propertyId = url.searchParams.get("property_id");
        for (const [name, value] of [["pipeline_id", pipelineId], ["broker_id", brokerId], ["property_id", propertyId]] as const) {
          if (value && !isUuid(value)) return apiJson({ error: `Use um UUID válido em ${name}` }, 400);
        }
        if (pipelineId) query = query.eq("pipeline_id", pipelineId);
        if (brokerId) query = query.eq("broker_id", brokerId);
        if (propertyId) query = query.eq("property_id", propertyId);
        if (search) {
          const clean = search.replace(/[,()%"\\]/g, " ").trim();
          const digits = phoneSearchDigits(search);
          if (clean) query = query.or(`nome.ilike.%${clean}%,code.ilike.%${clean}%,whatsapp.ilike.%${clean}%,email.ilike.%${clean}%${digits ? `,phone_normalized.ilike.%${digits}%` : ""}`);
        }

        const { data, error, count } = await query;
        if (error) return apiJson({ error: error.message }, 500);

        const { loadPipelineOutcomes } = await import("@/lib/pipeline-outcomes.server");
        const pipelines = await loadPipelineOutcomes(supabaseAdmin, auth.workspaceId);
        const today = todayIsoDate();
        let items = ((data ?? []) as CrmLeadRow[]).map((row) => enrichLead(row, today, pipelines));
        if (alerta) {
          items = items.filter((item) => item.alerta_followup.toLowerCase() === alerta.toLowerCase());
        }

        return apiJson({ count: items.length, total: count ?? 0, limit, offset, has_more: offset + (data?.length ?? 0) < (count ?? 0), data: items });
      },
      POST: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return apiJson({ error: "JSON inválido no corpo da requisição" }, 400);
        }

        const isBatch = Array.isArray(body);
        const parsed = isBatch
          ? z.array(leadInputSchema).min(1).max(200).safeParse(body)
          : leadInputSchema.safeParse(body);

        if (!parsed.success) {
          return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
        }

        const supabaseAdmin = auth.db;
        const list = isBatch ? (parsed.data as Array<z.infer<typeof leadInputSchema>>) : [parsed.data as z.infer<typeof leadInputSchema>];

        const createdRows: CrmLeadRow[] = [];
        for (const item of list) {
          const { data: created, error } = await supabaseAdmin
            .from("crm_leads")
            .insert({ ...toLeadInsert(auth.ownerId, item), workspace_id: auth.workspaceId })
            .select("*")
            .single();
          if (error) return apiJson({ error: error.message }, 400);
          createdRows.push(created as CrmLeadRow);
          const { startPendingDeliveries } = await import("@/lib/webhooks.server");
          await startPendingDeliveries(auth.workspaceId, created.id);
        }

        const { loadPipelineOutcomes } = await import("@/lib/pipeline-outcomes.server");
        const pipelines = await loadPipelineOutcomes(supabaseAdmin, auth.workspaceId);
        const today = todayIsoDate();
        const enriched = createdRows.map((row) => enrichLead(row, today, pipelines));
        return apiJson(isBatch ? { count: enriched.length, data: enriched } : { data: enriched[0] }, 201);
      },
    },
  },
});