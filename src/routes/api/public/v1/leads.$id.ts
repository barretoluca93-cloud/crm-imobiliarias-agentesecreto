import { createFileRoute } from "@tanstack/react-router";
import { enrichLead, type CrmLeadRow } from "@/lib/crm-constants";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

async function enrichWithPipelines(client: SupabaseClient<Database>, workspaceId: string, lead: CrmLeadRow) {
  const { loadPipelineOutcomes } = await import("@/lib/pipeline-outcomes.server");
  return enrichLead(lead, undefined, await loadPipelineOutcomes(client, workspaceId));
}
import { leadPatchSchema, toLeadUpdate } from "@/lib/crm-schemas";

async function findLeadByIdOrCode(workspaceId: string, idOrCode: string) {
  const { isUuid } = await import("@/lib/api-auth.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const query = supabaseAdmin.from("crm_leads").select("*").eq("workspace_id", workspaceId);
  const res = isUuid(idOrCode)
    ? await query.eq("id", idOrCode).maybeSingle()
    : await query.eq("code", idOrCode.toUpperCase()).maybeSingle();
  return res;
}

async function handleUpdate(request: Request, idOrCode: string) {
  const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
  const auth = await authenticateApiRequest(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiJson({ error: "JSON inválido no corpo da requisição" }, 400);
  }

  const parsed = leadPatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
  }

  const { data: existing, error: findErr } = await findLeadByIdOrCode(auth.workspaceId, idOrCode);
  if (findErr) return apiJson({ error: findErr.message }, 500);
  if (!existing) return apiJson({ error: "Lead não encontrado" }, 404);

  const updatePayload = toLeadUpdate(parsed.data, existing.historico, existing.custom_fields);

  if (Object.keys(updatePayload).length === 0) {
    return apiJson({ data: await enrichWithPipelines(auth.db, auth.workspaceId, existing as CrmLeadRow) });
  }

  const supabaseAdmin = auth.db;
  const { data: updated, error } = await supabaseAdmin
    .from("crm_leads")
    .update(updatePayload)
    .eq("id", existing.id)
    .eq("workspace_id", auth.workspaceId)
    .select("*")
    .single();
  if (error) return apiJson({ error: error.message }, 400);
  const { startPendingDeliveries } = await import("@/lib/webhooks.server");
  await startPendingDeliveries(auth.workspaceId, updated.id);
  return apiJson({ data: await enrichWithPipelines(auth.db, auth.workspaceId, updated as CrmLeadRow) });
}

export const Route = createFileRoute("/api/public/v1/leads/$id")({
  server: {
    handlers: {
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      GET: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const { data, error } = await findLeadByIdOrCode(auth.workspaceId, params.id);
        if (error) return apiJson({ error: error.message }, 500);
        if (!data) return apiJson({ error: "Lead não encontrado" }, 404);
        return apiJson({ data: await enrichWithPipelines(auth.db, auth.workspaceId, data as CrmLeadRow) });
      },
      PATCH: async ({ request, params }) => handleUpdate(request, params.id),
      PUT: async ({ request, params }) => handleUpdate(request, params.id),
      DELETE: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const { data: existing, error: findErr } = await findLeadByIdOrCode(auth.workspaceId, params.id);
        if (findErr) return apiJson({ error: findErr.message }, 500);
        if (!existing) return apiJson({ error: "Lead não encontrado" }, 404);

        const supabaseAdmin = auth.db;
        const { error } = await supabaseAdmin
          .from("crm_leads")
          .delete()
          .eq("id", existing.id)
          .eq("workspace_id", auth.workspaceId);
        if (error) return apiJson({ error: error.message }, 500);
        const { startPendingDeliveries } = await import("@/lib/webhooks.server");
        await startPendingDeliveries(auth.workspaceId, existing.id);
        return apiJson({ deleted: true, id: existing.id, code: existing.code });
      },
    },
  },
});