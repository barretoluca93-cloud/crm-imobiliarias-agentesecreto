import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type BillingStatus = {
  isOwner: boolean;
  subscription: { id: string; plan: "agente" | "comando"; status: string; paidUntil: string | null } | null;
};

const ws = z.object({ workspaceId: z.string().uuid() });

async function isWorkspaceOwner(supabase: any, workspaceId: string, userId: string) {
  const { data } = await supabase.from("crm_workspaces").select("owner_id").eq("id", workspaceId).maybeSingle();
  return data?.owner_id === userId;
}

export const getBillingStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.parse(i))
  .handler(async ({ data, context }): Promise<BillingStatus> => {
    const isOwner = await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId);
    const { data: rows } = await context.supabase.from("crm_plan_subscriptions")
      .select("id, plan, status, paid_until").eq("user_id", context.userId)
      .order("created_at", { ascending: false }).limit(5);
    const sub = rows?.find((r) => r.status === "authorized" || r.status === "paused") ?? rows?.find((r) => r.status === "pending") ?? null;
    return { isOwner, subscription: sub ? { id: sub.id, plan: sub.plan as "agente" | "comando", status: sub.status, paidUntil: sub.paid_until } : null };
  });

export const startSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.extend({ plan: z.enum(["agente", "comando"]), origin: z.string().max(200).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    if (!(await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId))) throw new Error("Somente o proprietário da conta pode contratar um plano.");
    const email = (context.claims as { email?: string }).email;
    if (!email) throw new Error("Sua conta não tem e-mail cadastrado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mercadopago, safeBackOrigin } = await import("@/lib/mercadopago.server");
    const { PLAN_PRICES_BRL, getPlan } = await import("@/lib/plans");
    const { data: row, error } = await supabaseAdmin.from("crm_plan_subscriptions")
      .insert({ user_id: context.userId, plan: data.plan }).select("id").single();
    if (error || !row) throw new Error("Não foi possível iniciar a assinatura.");
    try {
      const pre = await mercadopago<{ id: string; init_point: string }>("preapproval", {
        method: "POST", idempotencyKey: `sub-${row.id}-1`,
        body: {
          reason: `Agente Secreto CRM · Plano ${getPlan(data.plan).name}`,
          external_reference: row.id, payer_email: email,
          back_url: `${safeBackOrigin(data.origin)}/plano`, status: "pending",
          auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: PLAN_PRICES_BRL[data.plan], currency_id: "BRL" },
        },
      });
      await supabaseAdmin.from("crm_plan_subscriptions").update({ mp_preapproval_id: pre.id, checkout_url: pre.init_point }).eq("id", row.id);
      return { url: pre.init_point };
    } catch {
      await supabaseAdmin.from("crm_plan_subscriptions").delete().eq("id", row.id);
      throw new Error("O Mercado Pago não aceitou o pedido agora. Tente novamente em instantes.");
    }
  });

export const confirmSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ preapprovalId: z.string().regex(/^[A-Za-z0-9]{1,64}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("crm_plan_subscriptions").select("id").eq("mp_preapproval_id", data.preapprovalId).maybeSingle();
    if (!own) return { status: "unknown" };
    const { syncSubscription } = await import("@/lib/mercadopago.server");
    const sub = await syncSubscription(data.preapprovalId);
    return { status: sub?.status ?? "unknown" };
  });

export const cancelSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ subscriptionId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("crm_plan_subscriptions").select("id, mp_preapproval_id").eq("id", data.subscriptionId).maybeSingle();
    if (!own?.mp_preapproval_id) throw new Error("Assinatura não encontrada.");
    const { mercadopago, syncSubscription } = await import("@/lib/mercadopago.server");
    await mercadopago(`preapproval/${own.mp_preapproval_id}`, { method: "PUT", body: { status: "cancelled" } });
    await syncSubscription(own.mp_preapproval_id);
    return { ok: true };
  });
