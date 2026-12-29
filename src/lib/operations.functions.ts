import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resourceSchema, type Lookups, type RecordRow } from "@/lib/operations";
import { readAllPages } from "@/lib/paginated-reads.server";
import { classifyOperationApiError } from "@/lib/api-errors";

const workspaceInput = z.object({ workspaceId: z.string().uuid() });
export const listOperationInput = workspaceInput.extend({ resource: resourceSchema, page: z.number().int().min(1).max(100000).default(1), limit: z.number().int().min(1).max(1000).default(50), search: z.string().max(200).default(""), status: z.string().max(60).optional(), type: z.string().max(60).optional(), purpose: z.string().max(60).optional(), city: z.string().max(200).optional(), minPrice: z.number().nonnegative().optional(), maxPrice: z.number().nonnegative().optional(), bedrooms: z.number().int().nonnegative().optional() });

export const getOperationsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => listOperationInput.parse(input))
  .handler(async ({ data, context }) => {
    const { readRecords, requireOperationAccess } = await import("@/lib/operations.server");
    const access = await requireOperationAccess(context.supabase, data.workspaceId, data.resource);
    const { workspaceId, resource, ...options } = data;
    const result = await readRecords(context.supabase, workspaceId, resource, options);
    return { ...result, access };
  });

export const activitiesRangeInput = workspaceInput.extend({ from: z.string().datetime({ offset: true }), to: z.string().datetime({ offset: true }) }).refine((v) => {
  const span = Date.parse(v.to) - Date.parse(v.from);
  return span > 0 && span <= 62 * 86_400_000;
}, "Período inválido para o calendário.");

/** Atividades que começam no período, para o calendário da Agenda. */
export const getActivitiesInRangeFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => activitiesRangeInput.parse(input))
  .handler(async ({ data, context }) => {
    const { requireOperationAccess } = await import("@/lib/operations.server");
    const access = await requireOperationAccess(context.supabase, data.workspaceId, "atividades");
    try {
      const rows = await readAllPages((from, to) => context.supabase.from("crm_activities").select("*").eq("workspace_id", data.workspaceId).gte("starts_at", data.from).lt("starts_at", data.to).order("starts_at").order("id").range(from, to));
      return { rows: rows as unknown as RecordRow[], access };
    } catch {
      throw new Error("Não foi possível carregar a agenda.");
    }
  });

export const getLookupsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.parse(input))
  .handler(async ({ data, context }): Promise<Lookups> => {
    const { supabase } = context;
    const { readBrokerLabels } = await import("@/lib/broker-labels.server");
    try {
      const [leads, properties, brokers] = await Promise.all([
        readAllPages((from, to) => supabase.from("crm_leads").select("id,nome,code").eq("workspace_id", data.workspaceId).order("seq_num", { ascending: false }).order("id").range(from, to)),
        readAllPages((from, to) => supabase.from("crm_properties").select("id,title,code").eq("workspace_id", data.workspaceId).order("title").order("id").range(from, to)),
        readBrokerLabels(supabase, data.workspaceId),
      ]);
      return {
        leads: leads.map((row) => ({ id: row.id, label: `${row.code} — ${row.nome}` })),
        properties: properties.map((row) => ({ id: row.id, label: `${row.code} — ${row.title}` })),
        brokers: brokers.map((row) => ({ id: row.id, label: row.active ? row.name : `${row.name} (inativo)`, inactive: !row.active })),
      };
    } catch {
      throw new Error("Não foi possível carregar os vínculos.");
    }
  });

export const mutateOperationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.extend({ resource: resourceSchema, action: z.enum(["create", "update", "delete"]), id: z.string().uuid().nullable().default(null), payload: z.record(z.string(), z.unknown()).default({}) }).parse(input))
  .handler(async ({ data, context }) => {
    const { mutateRecord, requireOperationAccess } = await import("@/lib/operations.server");
    await requireOperationAccess(context.supabase, data.workspaceId, data.resource, true);
    let record: RecordRow;
    try {
      record = await mutateRecord(context.supabase, data.workspaceId, data.resource, data.action, data.id, data.payload);
    } catch (error) {
      throw new Error(classifyOperationApiError(error).message);
    }
    const { startPendingDeliveries } = await import("@/lib/webhooks.server");
    await startPendingDeliveries(data.workspaceId, record.id);
    return record;
  });

export const setDistributionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.extend({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { requireOperationAccess } = await import("@/lib/operations.server");
    await requireOperationAccess(context.supabase, data.workspaceId, "corretores", true);
    const { error } = await context.supabase.from("crm_workspaces").update({ distribution_enabled: data.enabled }).eq("id", data.workspaceId);
    if (error) throw new Error(error.message);
    return { enabled: data.enabled };
  });

export const getAuditFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.extend({ recordId: z.string().uuid().optional(), page: z.number().int().min(1).default(1) }).parse(input))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("crm_audit_events").select("*", { count: "exact" }).eq("workspace_id", data.workspaceId).order("created_at", { ascending: false }).range((data.page - 1) * 50, data.page * 50 - 1);
    if (data.recordId) q = q.eq("record_id", data.recordId);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: (rows ?? []) as unknown as RecordRow[], total: count ?? 0 };
  });

export const getInsightsDataFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: planInfo, error: planError } = await context.supabase.rpc("get_my_crm_plan", { _workspace_id: data.workspaceId });
    const { canUseReports } = await import("@/lib/plans");
    if (planError || !canUseReports((planInfo as { plan?: string } | null)?.plan)) {
      throw new Error("Relatórios não estão disponíveis no seu plano. Fale com o Agente Secreto para mudar de plano.");
    }
    async function all(table: "crm_activities" | "crm_pipelines") {
      const rows: RecordRow[] = [];
      for (let offset = 0; ; offset += 1000) {
        const result = await context.supabase.from(table).select("*").eq("workspace_id", data.workspaceId).order("id").range(offset, offset + 999);
        if (result.error) throw new Error(result.error.message);
        const page = result.data ?? [];
        rows.push(...page as unknown as RecordRow[]);
        if (page.length < 1000) return rows;
      }
    }
    const { readBrokerLabels } = await import("@/lib/broker-labels.server");
    const [activities, pipelines, brokers] = await Promise.all([all("crm_activities"), all("crm_pipelines"), readBrokerLabels(context.supabase, data.workspaceId)]);
    return { activities, pipelines, brokers };
  });

export const eraseLeadDataFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInput.extend({ leadId: z.string().uuid(), confirmationName: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("crm_erase_lead", { _workspace_id: data.workspaceId, _lead_id: data.leadId, _confirmation_name: data.confirmationName });
    if (error) throw new Error(error.message);
    return { erased: true };
  });