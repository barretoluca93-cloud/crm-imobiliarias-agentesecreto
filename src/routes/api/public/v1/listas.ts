import { createFileRoute } from "@tanstack/react-router";
import { classifyOperationApiError } from "@/lib/api-errors";
import { listOptionCreateSchema } from "@/lib/crm-schemas";

export const Route = createFileRoute("/api/public/v1/listas")({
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

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const url = new URL(request.url);
        const category = url.searchParams.get("category")?.trim();

        let query = supabaseAdmin
          .from("crm_list_options")
          .select("id, category, label, sort_order")
          .eq("workspace_id", auth.workspaceId)
          .order("sort_order", { ascending: true })
          .limit(500);
        if (category) query = query.eq("category", category);

        const { data, error } = await query;
        if (error) return apiJson({ error: "Não foi possível processar a requisição. Tente novamente." }, 500);

        const grouped: Record<string, Array<{ id: string; label: string; sort_order: number }>> = {};
        for (const row of data ?? []) {
          const bucket = grouped[row.category] ?? [];
          bucket.push({ id: row.id, label: row.label, sort_order: row.sort_order });
          grouped[row.category] = bucket;
        }
        return apiJson({ data: grouped, items: data ?? [] });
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
        const parsed = listOptionCreateSchema.safeParse(body);
        if (!parsed.success) {
          return apiJson({ error: "Dados inválidos", details: parsed.error.flatten() }, 400);
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: created, error } = await supabaseAdmin
          .from("crm_list_options")
          .insert({
            workspace_id: auth.workspaceId,
            owner_id: auth.ownerId,
            category: parsed.data.category,
            label: parsed.data.label,
            sort_order: parsed.data.sort_order ?? 99,
          })
          .select("id, category, label, sort_order")
          .single();
        if (error) {
          const failure = classifyOperationApiError(error);
          return apiJson({ error: failure.message }, failure.status);
        }
        return apiJson({ data: created }, 201);
      },
    },
  },
});