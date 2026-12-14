import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";

// Unsigned notifications are only a trigger: the real state is always fetched from Mercado Pago.
export const Route = createFileRoute("/api/public/mercadopago-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        let body: { type?: string | undefined; data?: { id?: string | undefined } | undefined } = {};
        try { body = z.object({ type: z.string().optional(), data: z.object({ id: z.union([z.string(), z.number()]).transform(String).optional() }).optional() }).parse(await request.json()); } catch { /* query-only form */ }
        const type = url.searchParams.get("type") ?? body.type ?? url.searchParams.get("topic");
        const id = url.searchParams.get("data.id") ?? body.data?.id ?? url.searchParams.get("id") ?? "";
        const { syncSubscription } = await import("@/lib/mercadopago.server");
        try {
          if (type === "subscription_preapproval" || type === "preapproval") {
            if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return new Response("ok");
            // Only look up subscriptions this app created, so callers cannot make it query arbitrary records.
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { data: known } = await supabaseAdmin.from("crm_plan_subscriptions").select("id").eq("mp_preapproval_id", id).maybeSingle();
            if (!known) return new Response("ok");
            await syncSubscription(id);
          }
          // Payment notifications are not looked up: renewals are picked up by the subscription notice and hourly recovery.
          return new Response("ok");
        } catch (e) {
          const status = (e as { status?: number }).status;
          if (status === 404 && type !== "subscription_authorized_payment") return new Response("ok");
          return new Response("retry", { status: 500 });
        }
      },
    },
  },
});
