import { createFileRoute } from "@tanstack/react-router";
import { contextItemUpsertSchema } from "@/lib/crm-schemas";

export const Route = createFileRoute("/api/public/v1/contexto")({
  server: {
    handlers: {
      DELETE: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;
        const key = new URL(request.url).searchParams.get("field_key");
        if (!key || !/^[a-z0-9_]{1,80}$/i.test(key)) return apiJson({ error: "Informe ?field_key=chave_do_campo" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("crm_context_items").delete()
          .eq("workspace_id", auth.workspaceId).eq("field_key", key).select("id").maybeSingle();
        if (error) return apiJson({ error: "Não foi possível excluir o campo" }, 400);
        if (!data) return apiJson({ error: "Campo não encontrado" }, 404);
        return apiJson({ deleted: true, field_key: key });
      },
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("crm_context_items")
          .select("id, field_key, label, value, sort_order, updated_at")
          .eq("workspace_id", auth.workspaceId)
          .order("sort_order", { ascending: true })
          .limit(100);
        if (error) return apiJson({ error: error.message }, 500);
        return apiJson({ count: (data ?? []).length, data: data ?? [] });
      },
      PUT: async ({ request }) => {
        const { apiJson, authenticateApiRequest } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return apiJson({ error: "JSON inválido" }, 400);
        }
        const parsed = contextItemUpsertSchema.safeParse(body);
        if (!parsed.success) {
          return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: saved, error } = await supabaseAdmin
          .from("crm_context_items")
          .upsert(
            {
              workspace_id: auth.workspaceId,
              owner_id: auth.ownerId,
              field_key: parsed.data.field_key,
              label: parsed.data.label,
              value: parsed.data.value,
              ...(parsed.data.sort_order !== undefined ? { sort_order: parsed.data.sort_order } : {}),
            },
            { onConflict: "workspace_id,field_key" },
          )
          .select("id, field_key, label, value, sort_order, updated_at")
          .single();
        if (error) return apiJson({ error: error.message }, 400);
        return apiJson({ data: saved });
      },
    },
  },
});