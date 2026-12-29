import { createFileRoute } from "@tanstack/react-router";
import { leadColumnCreateSchema } from "@/lib/crm-schemas";

export const Route = createFileRoute("/api/public/v1/colunas")({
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
        const url = new URL(request.url);
        const limit = Math.min(Math.max(Math.floor(Number(url.searchParams.get("limit")) || 100), 1), 1000);
        const offset = Math.max(Math.floor(Number(url.searchParams.get("offset")) || 0), 0);
        const { data, error, count } = await supabaseAdmin
          .from("crm_lead_columns")
          .select("id, column_key, label, data_type, selection_options, sort_order, created_at", { count: "exact" })
          .eq("workspace_id", auth.workspaceId)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
          .order("id")
          .range(offset, offset + limit - 1);
        if (error) return apiJson({ error: error.message }, 500);
        return apiJson({ count: (data ?? []).length, total: count ?? 0, limit, offset, has_more: offset + (data?.length ?? 0) < (count ?? 0), data: data ?? [] });
      },
      POST: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return apiJson({ error: "JSON inválido" }, 400);
        }
        const parsed = leadColumnCreateSchema.safeParse(body);
        if (!parsed.success) {
          return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
        }

        const supabaseAdmin = auth.db;
        const { data: existing } = await supabaseAdmin
          .from("crm_lead_columns")
          .select("sort_order")
          .eq("workspace_id", auth.workspaceId)
          .order("sort_order", { ascending: false })
          .limit(1);
        const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1;

        const { data: created, error } = await supabaseAdmin
          .from("crm_lead_columns")
          .insert({
            workspace_id: auth.workspaceId,
            owner_id: auth.ownerId,
            column_key: parsed.data.column_key,
            label: parsed.data.label,
            data_type: parsed.data.data_type,
            selection_options: parsed.data.selection_options,
            sort_order: nextOrder,
          })
          .select("id, column_key, label, data_type, selection_options, sort_order, created_at")
          .single();
        if (error) {
          if (error.code === "23505") return apiJson({ error: "Já existe uma coluna com essa chave" }, 409);
          return apiJson({ error: error.message }, 400);
        }
        return apiJson({ data: created }, 201);
      },
      DELETE: async ({ request }) => {
        const { apiJson, authenticateApiRequest, isUuid } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const url = new URL(request.url);
        const id = url.searchParams.get("id")?.trim();
        const columnKey = url.searchParams.get("column_key")?.trim().toLowerCase();
        if (!id && !columnKey) {
          return apiJson({ error: "Informe ?id=... ou ?column_key=..." }, 400);
        }

        const supabaseAdmin = auth.db;
        let query = supabaseAdmin.from("crm_lead_columns").delete().eq("workspace_id", auth.workspaceId);
        if (id) {
          if (!isUuid(id)) return apiJson({ error: "ID inválido" }, 400);
          query = query.eq("id", id);
        } else if (columnKey) {
          query = query.eq("column_key", columnKey);
        }
        const { data, error } = await query.select("id, column_key").maybeSingle();
        if (error) return apiJson({ error: error.message }, 400);
        if (!data) return apiJson({ error: "Coluna não encontrada" }, 404);
        return apiJson({ deleted: true, ...data });
      },
    },
  },
});