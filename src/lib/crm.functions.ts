import { planLimitMessage } from "@/lib/plans";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type CrmLeadColumn, type CrmLeadRow } from "@/lib/crm-constants";
import { classifyOperationApiError } from "@/lib/api-errors";
import { getWorkspaceAccess } from "@/lib/workspace-access";
import { readAllPages } from "@/lib/paginated-reads.server";
import {
  selectionOptionsSchema,
  apiKeyCreateSchema,
  contextItemUpsertSchema,
  leadColumnCreateSchema,
  leadInputSchema,
  leadPatchSchema,
  listOptionCreateSchema,
  toLeadInsert,
  toLeadUpdate,
} from "@/lib/crm-schemas";

const workspaceInputSchema = z.object({ workspaceId: z.string().uuid() });
const workspaceId = z.string().uuid();

export const getWorkspaceAccessFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error: claimError } = await supabase.rpc("claim_crm_invitations");
    if (claimError) throw new Error("Não foi possível ativar seu convite.");
    const { data: role, error } = await supabase.rpc("crm_workspace_role", { _workspace_id: data.workspaceId });
    if (error || !role) throw new Error("Você não tem acesso a este empreendimento.");
    return getWorkspaceAccess(role);
  });

export const getWorkspaceDataFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const workspaceId = data.workspaceId;
    const { error: claimError } = await supabase.rpc("claim_crm_invitations");
    if (claimError) throw new Error("Não foi possível ativar seu convite.");

    const [roleRes, listsRes, ctxRes, colsRes, properties, brokers, pipelinesRes] = await Promise.all([
      supabase.rpc("crm_workspace_role", { _workspace_id: workspaceId }),
      supabase.from("crm_list_options").select("id, category, label, sort_order").eq("workspace_id", workspaceId).order("sort_order", { ascending: true }).limit(500),
      supabase.from("crm_context_items").select("id, field_key, label, value, sort_order, updated_at").eq("workspace_id", workspaceId).order("sort_order", { ascending: true }).limit(100),
      supabase.from("crm_lead_columns").select("id, column_key, label, data_type, selection_options, sort_order").eq("workspace_id", workspaceId).order("sort_order", { ascending: true }).order("created_at", { ascending: true }).limit(100),
      readAllPages((from, to) => supabase.from("crm_properties").select("id,code,title").eq("workspace_id", workspaceId).order("title").order("id").range(from, to)),
      readAllPages((from, to) => supabase.from("crm_brokers").select("id,name").eq("workspace_id", workspaceId).order("name").order("id").range(from, to)),
      supabase.from("crm_pipelines").select("id,name,stages,lost_stage,won_stage").eq("workspace_id", workspaceId).order("name").limit(100),
    ]);

    if (roleRes.error || !roleRes.data) throw new Error("Você não tem acesso a este empreendimento.");
    if (listsRes.error || ctxRes.error || colsRes.error || pipelinesRes.error) throw new Error("Não foi possível carregar as configurações.");
    const access = getWorkspaceAccess(roleRes.data);
    const listOptions = listsRes.data ?? [];
    const contextItems = ctxRes.data ?? [];
    const leadColumns = (colsRes.data ?? []) as CrmLeadColumn[];

    const leads: CrmLeadRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await supabase.from("crm_leads").select("*").eq("workspace_id", workspaceId).order("seq_num", { ascending: false }).order("id").range(offset, offset + 999);
      if (res.error) throw new Error("Não foi possível carregar os leads.");
      const page = res.data ?? [];
      leads.push(...page as CrmLeadRow[]);
      if (page.length < 1000) break;
    }

    return { access, leads, listOptions, contextItems, leadColumns, relations: { properties, brokers, pipelines: pipelinesRes.data ?? [] } };
  });

export const createLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => leadInputSchema.extend({ workspaceId }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: ownerId, error: ownerError } = await supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Não foi possível identificar o empreendimento.");
    const { data: created, error } = await supabase
      .from("crm_leads")
      .insert({ ...toLeadInsert(ownerId, data), workspace_id: data.workspaceId })
      .select("*")
      .single();
    if (error) throw new Error(planLimitMessage(error.message) ?? error.message);
    const { startPendingDeliveries } = await import("@/lib/webhooks.server");
    await startPendingDeliveries(data.workspaceId, created.id);
    return created as CrmLeadRow;
  });

export const updateLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), patch: leadPatchSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    let prevHistorico: string | undefined;
    let prevCustomFields: unknown;
    if (data.patch.append_historico || data.patch.custom_fields !== undefined) {
      const { data: existing } = await supabase.from("crm_leads").select("historico, custom_fields").eq("workspace_id", data.workspaceId).eq("id", data.id).single();
      prevHistorico = existing?.historico ?? "";
      prevCustomFields = existing?.custom_fields;
    }
    const updatePayload = toLeadUpdate(data.patch, prevHistorico, prevCustomFields);
    const { data: updated, error } = await supabase
      .from("crm_leads")
      .update(updatePayload)
      .eq("workspace_id", data.workspaceId)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const { startPendingDeliveries } = await import("@/lib/webhooks.server");
    await startPendingDeliveries(data.workspaceId, updated.id);
    return updated as CrmLeadRow;
  });

export const deleteLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: deleted, error } = await context.supabase.from("crm_leads").delete().eq("workspace_id", data.workspaceId).eq("id", data.id).select("id");
    if (error) throw new Error(classifyOperationApiError(error).message);
    if (!deleted?.length) throw new Error("Registro não encontrado.");
    const { startPendingDeliveries } = await import("@/lib/webhooks.server");
    await startPendingDeliveries(data.workspaceId, data.id);
    return { deleted: true, id: data.id };
  });

export const updateLeadColumnOptionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), selection_options: selectionOptionsSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase.from("crm_lead_columns")
      .update({ selection_options: data.selection_options }).eq("workspace_id", data.workspaceId).eq("id", data.id).eq("data_type", "select").select("id").single();
    if (error) throw new Error(classifyOperationApiError(error).message);
    return updated;
  });

export const createLeadColumnFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, column: leadColumnCreateSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ownerId, error: ownerError } = await context.supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Não foi possível identificar o empreendimento.");
    const { data: existing } = await context.supabase
      .from("crm_lead_columns")
      .select("sort_order")
      .eq("workspace_id", data.workspaceId)
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1;
    const { data: created, error } = await context.supabase
      .from("crm_lead_columns")
      .insert({
        workspace_id: data.workspaceId,
        owner_id: ownerId,
        column_key: data.column.column_key,
        label: data.column.label,
        data_type: data.column.data_type,
        selection_options: data.column.selection_options,
        sort_order: nextOrder,
      })
      .select("id, column_key, label, data_type, selection_options, sort_order")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("Já existe uma coluna com esse nome.");
      throw new Error(error.message);
    }
    return created as CrmLeadColumn;
  });

export const deleteLeadColumnFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_lead_columns").delete().eq("workspace_id", data.workspaceId).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });

export const addListOptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => listOptionCreateSchema.extend({ workspaceId }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ownerId, error: ownerError } = await context.supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Não foi possível identificar o empreendimento.");
    const { data: existing } = await context.supabase
      .from("crm_list_options")
      .select("sort_order")
      .eq("workspace_id", data.workspaceId)
      .eq("category", data.category)
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = data.sort_order ?? ((existing?.[0]?.sort_order ?? -1) + 1);
    const { data: created, error } = await context.supabase
      .from("crm_list_options")
      .insert({ workspace_id: data.workspaceId, owner_id: ownerId, category: data.category, label: data.label, sort_order: nextOrder })
      .select("id, category, label, sort_order")
      .single();
    if (error) throw new Error(classifyOperationApiError(error).message);
    return created;
  });

export const deleteListOptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_list_options").delete().eq("workspace_id", data.workspaceId).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });

export const upsertContextItemFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => contextItemUpsertSchema.extend({ workspaceId }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ownerId, error: ownerError } = await context.supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Não foi possível identificar o empreendimento.");
    const { data: saved, error } = await context.supabase
      .from("crm_context_items")
      .upsert(
        {
          workspace_id: data.workspaceId,
          owner_id: ownerId,
          field_key: data.field_key,
          label: data.label,
          value: data.value,
          ...(data.sort_order !== undefined ? { sort_order: data.sort_order } : {}),
        },
        { onConflict: "workspace_id,field_key" },
      )
      .select("id, field_key, label, value, sort_order, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });

export const listApiKeysFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: keys, error } = await context.supabase
      .from("crm_api_keys")
      .select("id, name, key_prefix, is_active, request_count, last_used_at, created_at")
      .eq("workspace_id", data.workspaceId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return keys ?? [];
  });

export const createApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => apiKeyCreateSchema.extend({ workspaceId }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: ownerId, error: ownerError } = await context.supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Você não tem acesso a este empreendimento.");
    const { generateRawApiKey, sha256Hex } = await import("@/lib/api-auth.server");
    const { rawKey, prefix } = generateRawApiKey();
    const hash = await sha256Hex(rawKey);
    const { data: created, error } = await context.supabase
      .from("crm_api_keys")
      .insert({
        workspace_id: data.workspaceId,
        owner_id: ownerId,
        name: data.name,
        key_prefix: prefix,
        key_hash: hash,
      })
      .select("id, name, key_prefix, is_active, request_count, last_used_at, created_at")
      .single();
    if (error) throw new Error(error.message);
    return { key: created, rawKey };
  });

export const toggleApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), is_active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("crm_api_keys")
      .update({ is_active: data.is_active })
      .eq("workspace_id", data.workspaceId)
      .eq("id", data.id)
      .select("id, name, key_prefix, is_active, request_count, last_used_at, created_at")
      .single();
    if (error) throw new Error(error.message);
    return updated;
  });

export const deleteApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_api_keys").delete().eq("workspace_id", data.workspaceId).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });
