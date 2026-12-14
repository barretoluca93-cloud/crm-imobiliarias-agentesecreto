import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";

// Notifications must carry a valid Mercado Pago x-signature; the real state is still fetched from Mercado Pago.
async function validSignature(request: Request, dataId: string): Promise<boolean> {
  const secret = process.env["MERCADOPAGO_WEBHOOK_SECRET"];
  const header = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id") ?? "";
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const ts = parts["ts"]; const v1 = parts["v1"];
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  return hex === v1.toLowerCase();
}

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
            // Without a configured signing secret, notices are ignored and the hourly recovery picks up changes.
            if (!process.env["MERCADOPAGO_WEBHOOK_SECRET"]) return new Response("ok");
            if (!(await validSignature(request, id))) return new Response("unauthorized", { status: 401 });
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
