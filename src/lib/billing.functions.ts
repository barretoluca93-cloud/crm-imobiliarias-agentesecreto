import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { safeBackOrigin } from "@/lib/billing";
import { PLAN_PRICES_BRL, getPlan } from "@/lib/plans";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type BillingStatus = {
  isOwner: boolean;
  subscription: { id: string; preapprovalId: string | null; plan: "agente" | "comando"; status: string; paidUntil: string | null; changePending: boolean } | null;
};
const ws = z.object({ workspaceId: z.string().uuid() });
async function isWorkspaceOwner(client: SupabaseClient<Database>, workspaceId: string, userId: string) {
  const { data, error } = await client.from("crm_workspaces").select("owner_id").eq("id", workspaceId).maybeSingle();
  if (error) throw new Error("Não foi possível conferir o proprietário da conta.");
  return data?.owner_id === userId;
}

export const getBillingStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).inputValidator((i) => ws.parse(i))
  .handler(async ({ data, context }): Promise<BillingStatus> => {
    const isOwner = await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId);
    if (!isOwner) return { isOwner, subscription: null };
    const { data: rows, error } = await context.supabase.from("crm_plan_subscriptions")
      .select("id, plan, status, paid_until, mp_preapproval_id, plan_change_at").eq("user_id", context.userId)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1);
    if (error) throw new Error("Não foi possível carregar a assinatura.");
    const sub = rows?.[0];
    return { isOwner, subscription: sub ? { id: sub.id, preapprovalId: sub.mp_preapproval_id, plan: sub.plan as "agente" | "comando", status: sub.status, paidUntil: sub.paid_until, changePending: !!sub.plan_change_at } : null };
  });

export const startSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.extend({ plan: z.enum(["agente", "comando"]), origin: z.string().max(200).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    if (!(await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId))) throw new Error("Somente o titular da conta pode contratar um plano.");
    const { data: auth, error: authError } = await context.supabase.auth.getUser();
    if (authError || !auth.user?.email) throw new Error("Não foi possível confirmar seu e-mail.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mercadopago, MercadoPagoError } = await import("@/lib/mercadopago.server");
    const { data: existing, error: readError } = await supabaseAdmin.from("crm_plan_subscriptions").select("*")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (readError) throw new Error("Não foi possível conferir sua assinatura.");
    if (existing && (existing.status === "authorized" || existing.status === "paused" || (existing.status === "cancelled" && existing.paid_until && Date.parse(existing.paid_until) > Date.now()))) {
      throw new Error("Você já tem uma assinatura. Cancele e aguarde o fim do período antes de contratar outro plano.");
    }
    if (existing?.status === "pending" && existing.plan !== data.plan) throw new Error("Cancele a assinatura pendente antes de escolher outro plano.");
    let row = existing?.status === "pending" ? existing : null;
    if (!row) {
      const inserted = await supabaseAdmin.from("crm_plan_subscriptions").insert({ user_id: context.userId, plan: data.plan }).select("*").single();
      if (inserted.error || !inserted.data) throw new Error("Já existe uma contratação em andamento. Atualize a página para continuar.");
      row = inserted.data;
    }
    if (row.checkout_url) return { url: row.checkout_url };
    try {
      const pre = await mercadopago<{ id: string; init_point: string }>("preapproval", {
        method: "POST", idempotencyKey: `sub-${row.id}-${row.attempt}`,
        body: {
          reason: `Agente Secreto CRM · Plano ${getPlan(data.plan).name}`,
          external_reference: row.id, payer_email: auth.user.email,
          back_url: `${safeBackOrigin(data.origin)}/plano`, status: "pending",
          auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: PLAN_PRICES_BRL[data.plan], currency_id: "BRL" },
        },
      });
      const url = new URL(pre.init_point);
      if (url.protocol !== "https:" || !/^[A-Za-z0-9]{1,64}$/.test(pre.id)) throw new Error("Resposta inválida do Mercado Pago.");
      const { error } = await supabaseAdmin.from("crm_plan_subscriptions").update({ mp_preapproval_id: pre.id, checkout_url: pre.init_point, last_error: null }).eq("id", row.id);
      if (error) throw new Error("A assinatura foi iniciada, mas não foi possível registrar o resultado. Tente continuar novamente.");
      return { url: pre.init_point };
    } catch (error) {
      // Timeouts/5xx keep the attempt and key. A corrected 4xx gets the next attempt.
      if (error instanceof MercadoPagoError && error.status >= 400 && error.status < 500 && error.status !== 429) {
        await supabaseAdmin.from("crm_plan_subscriptions").update({ attempt: row.attempt + 1, last_error: error.message }).eq("id", row.id).eq("attempt", row.attempt);
      }
      throw error instanceof MercadoPagoError ? new Error(error.message) : error;
    }
  });

export const confirmSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.extend({ preapprovalId: z.string().regex(/^[A-Za-z0-9]{1,64}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    if (!(await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId))) throw new Error("Assinatura não encontrada.");
    const { data: own, error } = await context.supabase.from("crm_plan_subscriptions").select("id").eq("user_id", context.userId).eq("mp_preapproval_id", data.preapprovalId).maybeSingle();
    if (error || !own) throw new Error("Assinatura não encontrada.");
    const { syncSubscription } = await import("@/lib/mercadopago.server");
    const sub = await syncSubscription(data.preapprovalId);
    return { status: sub?.status ?? "unknown" };
  });

export const cancelSubscriptionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.extend({ subscriptionId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    if (!(await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId))) throw new Error("Assinatura não encontrada.");
    const { data: own, error } = await context.supabase.from("crm_plan_subscriptions").select("id, mp_preapproval_id").eq("user_id", context.userId).eq("id", data.subscriptionId).maybeSingle();
    if (error || !own) throw new Error("Assinatura não encontrada.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mercadopago, syncSubscription } = await import("@/lib/mercadopago.server");
    if (own.mp_preapproval_id) {
      await mercadopago(`preapproval/${own.mp_preapproval_id}`, { method: "PUT", body: { status: "cancelled" } });
      await syncSubscription(own.mp_preapproval_id);
    } else {
      throw new Error("A contratação está aguardando resposta do Mercado Pago. Continue a contratação para recuperar o resultado antes de cancelar.");
    }
    return { ok: true };
  });

/** Schedule a plan change; only a verified new-price payment grants the target plan. */
export const changeSubscriptionPlanFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => ws.extend({ subscriptionId: z.string().uuid(), plan: z.enum(["agente", "comando"]) }).parse(i))
  .handler(async ({ data, context }) => {
    if (!(await isWorkspaceOwner(context.supabase, data.workspaceId, context.userId))) throw new Error("Somente o titular da conta pode mudar o plano.");
    const { data: own, error } = await context.supabase.from("crm_plan_subscriptions").select("id, plan, status, mp_preapproval_id, plan_change_at").eq("user_id", context.userId).eq("id", data.subscriptionId).maybeSingle();
    if (error || !own) throw new Error("Assinatura não encontrada.");
    if (own.status !== "authorized" || !own.mp_preapproval_id) throw new Error("Só é possível mudar o plano de uma assinatura ativa.");
    if (own.plan === data.plan && !own.plan_change_at) return { ok: true };
    if (own.plan_change_at && own.plan !== data.plan) throw new Error("Aguarde a cobrança da mudança pendente antes de escolher outro plano.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { mercadopago, MercadoPagoError } = await import("@/lib/mercadopago.server");
    // Reserve the target before the provider call. Ambiguous failures remain pending,
    // never grant access, and can be retried with the same target.
    if (!own.plan_change_at) {
      const reserved = await supabaseAdmin.from("crm_plan_subscriptions")
        .update({ plan: data.plan, plan_change_at: new Date().toISOString(), last_error: null })
        .eq("id", own.id).eq("status", "authorized").eq("plan", own.plan).is("plan_change_at", null)
        .select("id").maybeSingle();
      if (reserved.error || !reserved.data) throw new Error("Já existe uma alteração em andamento. Atualize a página.");
    }
    try {
      await mercadopago(`preapproval/${encodeURIComponent(own.mp_preapproval_id)}`, {
        method: "PUT",
        body: { reason: `Agente Secreto CRM · Plano ${getPlan(data.plan).name}`, auto_recurring: { transaction_amount: PLAN_PRICES_BRL[data.plan], currency_id: "BRL" } },
      });
    } catch (e) {
      throw e instanceof MercadoPagoError ? new Error("O Mercado Pago não aceitou a mudança de plano. Tente novamente em instantes.") : e;
    }
    return { ok: true };
  });
