import { createFileRoute } from "@tanstack/react-router";
import { listOptionCreateSchema } from "@/lib/crm-schemas";

export const Route = createFileRoute("/api/public/v1/listas/$id")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, isUuid } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;
        if (!isUuid(params.id)) return apiJson({ error: "ID inválido" }, 400);
        let raw: unknown;
        try { raw = await request.json(); } catch { return apiJson({ error: "JSON inválido" }, 400); }
        const parsed = listOptionCreateSchema.partial().safeParse(raw);
        if (!parsed.success) return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
        const patch = {
          ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
          ...(parsed.data.label !== undefined ? { label: parsed.data.label } : {}),
          ...(parsed.data.sort_order !== undefined ? { sort_order: parsed.data.sort_order } : {}),
        };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.from("crm_list_options").update(patch)
          .eq("id", params.id).eq("workspace_id", auth.workspaceId).select("id, category, label, sort_order").maybeSingle();
        if (error) return apiJson({ error: "Não foi possível alterar a opção" }, 400);
        if (!data) return apiJson({ error: "Opção não encontrada" }, 404);
        return apiJson({ data });
      },
      OPTIONS: async () => {
        const { apiOptionsResponse } = await import("@/lib/api-auth.server");
        return apiOptionsResponse();
      },
      DELETE: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, isUuid } = await import("@/lib/api-auth.server");
        const auth = await authenticateApiRequest(request);
        if (!auth.ok) return auth.response;
        if (!isUuid(params.id)) return apiJson({ error: "ID inválido" }, 400);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("crm_list_options")
          .delete()
          .eq("id", params.id)
          .eq("workspace_id", auth.workspaceId);
        if (error) return apiJson({ error: error.message }, 500);
        return apiJson({ deleted: true, id: params.id });
      },
    },
  },
});