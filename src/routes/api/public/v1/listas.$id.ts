import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/v1/listas/$id")({
  server: {
    handlers: {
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
          .eq("owner_id", auth.ownerId);
        if (error) return apiJson({ error: error.message }, 500);
        return apiJson({ deleted: true, id: params.id });
      },
    },
  },
});