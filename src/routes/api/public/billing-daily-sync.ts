import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Daily safety net: notifications can be lost and failed renewals arrive late.
export const Route = createFileRoute("/api/public/billing-daily-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { syncSubscription, expireIfDue } = await import("@/lib/mercadopago.server");
        const { data } = await supabaseAdmin.from("crm_plan_subscriptions").select("user_id, mp_preapproval_id, status")
          .in("status", ["pending", "authorized", "paused", "cancelled"]).not("mp_preapproval_id", "is", null).limit(500);
        let synced = 0;
        for (const row of data ?? []) {
          if (row.status === "cancelled") { await expireIfDue(row.user_id); continue; }
          try { await syncSubscription(row.mp_preapproval_id!); synced++; } catch { /* next run retries */ }
        }
        return Response.json({ synced });
      },
    },
  },
});
