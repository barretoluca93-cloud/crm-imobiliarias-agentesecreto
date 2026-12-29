import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { DEFINITIONS, TABLES, parsePayload, type Resource, type RecordRow } from "@/lib/operations";

export async function readRecords(client: SupabaseClient<Database>, workspaceId: string, resource: Resource, options: { page?: number | undefined; offset?: number | undefined; limit?: number | undefined; search?: string | undefined; status?: string | undefined; type?: string | undefined; purpose?: string | undefined; city?: string | undefined; minPrice?: number | undefined; maxPrice?: number | undefined; bedrooms?: number | undefined } = {}) {
  const limit = options.limit ?? 50, page = options.page ?? 1;
  const from = options.offset ?? (page - 1) * limit;
  let query = client.from(TABLES[resource]).select("*", { count: "exact" }).eq("workspace_id", workspaceId).order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, from + limit - 1);
  if (options.search) {
    const clean = options.search.replace(/[,()%"\\]/g, " ").trim();
    const columns = resource === "corretores" || resource === "funis" || resource === "webhooks" ? ["name"] : resource === "imoveis" ? ["title", "code", "city", "neighborhood"] : resource === "consentimentos" ? ["purpose"] : resource === "solicitacoes" ? ["details"] : ["title"];
    if (clean) query = query.or(columns.map((c) => `${c}.ilike.%${clean}%`).join(","));
  }
  if (options.status && ["imoveis", "atividades", "propostas", "consentimentos", "solicitacoes"].includes(resource)) query = query.filter("status", "eq", options.status);
  if (resource === "imoveis") {
    if (options.type) query = query.filter("property_type", "eq", options.type);
    if (options.purpose) query = query.filter("purpose", "eq", options.purpose);
    if (options.city) query = query.ilike("city", `%${options.city}%`);
    if (options.minPrice !== undefined) query = query.gte(options.purpose === "Locação" ? "rental_price" : "sale_price", options.minPrice);
    if (options.maxPrice !== undefined) query = query.lte(options.purpose === "Locação" ? "rental_price" : "sale_price", options.maxPrice);
    if (options.bedrooms !== undefined) query = query.gte("bedrooms", options.bedrooms);
  }
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as unknown as RecordRow[], total: count ?? 0, page, limit };
}

export async function mutateRecord(client: SupabaseClient<Database>, workspaceId: string, resource: Resource, action: "create" | "update" | "delete", id: string | null, raw: unknown) {
  const paths = resource === 'imoveis' && action === 'delete' && id ? await (await import('@/lib/property-cleanup.server')).collectPropertyPaths(client, workspaceId, id) : [];
  let payload: Record<string, Json> = {};
  if (action !== "delete") {
    if (action === "update") {
      if (!id) throw new Error("Identificador obrigatório.");
      const { data: existing, error } = await client.from(TABLES[resource]).select("*").eq("workspace_id", workspaceId).eq("id", id).single();
      if (error || !existing) throw new Error("Registro não encontrado.");
      payload = parsePayload(resource, { ...existing, ...(raw as object) });
    } else payload = parsePayload(resource, raw);
  }
  const { data, error } = await client.rpc("crm_mutate_record", { _workspace_id: workspaceId, _table: TABLES[resource], _action: action, ...(id ? { _id: id } : {}), _payload: payload });
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  const record = data as unknown as RecordRow;
  if (paths.length) await (await import('@/lib/property-cleanup.server')).removeDeletedPropertyObjects(paths);
  if (resource === "webhooks" && action === "create") {
    const { createEndpointSecret } = await import("@/lib/webhooks.server");
    return { ...record, signing_secret: await createEndpointSecret(record.id) };
  }
  return record;
}

export async function requireOperationAccess(client: SupabaseClient<Database>, workspaceId: string, resource: Resource, writing = false) {
  const { data: role, error } = await client.rpc("crm_workspace_role", { _workspace_id: workspaceId });
  if (error || !role) throw new Error("Você não tem acesso a este empreendimento.");
  if ((DEFINITIONS[resource].ownerOnly && writing && role !== "owner") || (writing && role === "viewer")) throw new Error("Sem permissão para alterar este cadastro.");
  if (["corretores", "webhooks", "solicitacoes", "consentimentos"].includes(resource) && role !== "owner") throw new Error("Área exclusiva dos Proprietários.");
  return { canEdit: role === "owner" || (!DEFINITIONS[resource].ownerOnly && role === "editor"), isOwner: role === "owner" };
}