import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEFAULT_CONTEXT_ITEMS, DEFAULT_LISTS, LIST_CATEGORIES, type CrmLeadRow } from "@/lib/crm-constants";
import {
  apiKeyCreateSchema,
  contextItemUpsertSchema,
  leadInputSchema,
  leadPatchSchema,
  listOptionCreateSchema,
  toLeadInsert,
  toLeadUpdate,
} from "@/lib/crm-schemas";

export const getWorkspaceDataFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const [listsRes, ctxRes] = await Promise.all([
      supabase.from("crm_list_options").select("id, category, label, sort_order").order("sort_order", { ascending: true }).limit(500),
      supabase.from("crm_context_items").select("id, field_key, label, value, sort_order, updated_at").order("sort_order", { ascending: true }).limit(100),
    ]);

    let listOptions = listsRes.data ?? [];
    let contextItems = ctxRes.data ?? [];

    if (listOptions.length === 0) {
      const seedRows: Array<{ owner_id: string; category: string; label: string; sort_order: number }> = [];
      for (const cat of LIST_CATEGORIES) {
        DEFAULT_LISTS[cat.key].forEach((label, idx) => {
          seedRows.push({ owner_id: userId, category: cat.key, label, sort_order: idx });
        });
      }
      const inserted = await supabase
        .from("crm_list_options")
        .upsert(seedRows, { onConflict: "owner_id,category,label" })
        .select("id, category, label, sort_order")
        .order("sort_order", { ascending: true });
      listOptions = inserted.data ?? [];
    }

    if (contextItems.length === 0) {
      const seedCtx = DEFAULT_CONTEXT_ITEMS.map((item, idx) => ({
        owner_id: userId,
        field_key: item.field_key,
        label: item.label,
        value: item.value,
        sort_order: idx,
      }));
      const insertedCtx = await supabase
        .from("crm_context_items")
        .upsert(seedCtx, { onConflict: "owner_id,field_key" })
        .select("id, field_key, label, value, sort_order, updated_at")
        .order("sort_order", { ascending: true });
      contextItems = insertedCtx.data ?? [];
    }

    const leadsRes = await supabase
      .from("crm_leads")
      .select("*")
      .order("seq_num", { ascending: false })
      .limit(1000);

    return {
      leads: (leadsRes.data ?? []) as CrmLeadRow[],
      listOptions,
      contextItems,
    };
  });

export const createLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => leadInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: created, error } = await supabase
      .from("crm_leads")
      .insert(toLeadInsert(userId, data))
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return created as CrmLeadRow;
  });

export const updateLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), patch: leadPatchSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    let prevHistorico: string | undefined;
    if (data.patch.append_historico) {
      const { data: existing } = await supabase.from("crm_leads").select("historico").eq("id", data.id).single();
      prevHistorico = existing?.historico ?? "";
    }
    const updatePayload = toLeadUpdate(data.patch, prevHistorico);

    const { data: updated, error } = await supabase
      .from("crm_leads")
      .update(updatePayload)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return updated as CrmLeadRow;
  });

export const deleteLeadFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_leads").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true, id: data.id };
  });

export const addListOptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => listOptionCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("crm_list_options")
      .select("sort_order")
      .eq("category", data.category)
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = data.sort_order ?? ((existing?.[0]?.sort_order ?? -1) + 1);
    const { data: created, error } = await context.supabase
      .from("crm_list_options")
      .insert({ owner_id: context.userId, category: data.category, label: data.label, sort_order: nextOrder })
      .select("id, category, label, sort_order")
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteListOptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_list_options").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });

export const upsertContextItemFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => contextItemUpsertSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: saved, error } = await context.supabase
      .from("crm_context_items")
      .upsert(
        {
          owner_id: context.userId,
          field_key: data.field_key,
          label: data.label,
          value: data.value,
          ...(data.sort_order !== undefined ? { sort_order: data.sort_order } : {}),
        },
        { onConflict: "owner_id,field_key" },
      )
      .select("id, field_key, label, value, sort_order, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });

export const listApiKeysFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("crm_api_keys")
      .select("id, name, key_prefix, is_active, request_count, last_used_at, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => apiKeyCreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { generateRawApiKey, sha256Hex } = await import("@/lib/api-auth.server");
    const { rawKey, prefix } = generateRawApiKey();
    const hash = await sha256Hex(rawKey);
    const { data: created, error } = await context.supabase
      .from("crm_api_keys")
      .insert({
        owner_id: context.userId,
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
  .inputValidator((input) => z.object({ id: z.string().uuid(), is_active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("crm_api_keys")
      .update({ is_active: data.is_active })
      .eq("id", data.id)
      .select("id, name, key_prefix, is_active, request_count, last_used_at, created_at")
      .single();
    if (error) throw new Error(error.message);
    return updated;
  });

export const deleteApiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_api_keys").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });