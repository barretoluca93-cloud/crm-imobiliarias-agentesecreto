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
        const { mercadopago, syncSubscription } = await import("@/lib/mercadopago.server");
        try {
          if (type === "subscription_preapproval" || type === "preapproval") {
            if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return new Response("ok");
            await syncSubscription(id);
          } else if (type === "subscription_authorized_payment") {
            if (!/^\d{1,30}$/.test(id)) return new Response("ok");
            const payment = await mercadopago<{ preapproval_id?: string }>(`authorized_payments/${id}`);
            if (payment.preapproval_id && /^[A-Za-z0-9]{1,64}$/.test(payment.preapproval_id)) await syncSubscription(payment.preapproval_id);
          }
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
