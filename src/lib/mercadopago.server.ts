import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hasPaidPlanChange, verifiedSubscription } from "@/lib/billing";
import { PLAN_PRICES_BRL, type PaidPlanId } from "@/lib/plans";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";
export class MercadoPagoError extends Error {
  constructor(public status: number, public detail: string) {
    super(`Mercado Pago [${status}]: ${detail}`);
  }
}
export async function mercadopago<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const lovableKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['MERCADOPAGO_CONNECTION_KEY'];
  if (!lovableKey || !connectionKey) throw new Error("Mercado Pago não está configurado.");
  const response = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Mercado Pago failed [${response.status}]: ${detail}`);
    throw new MercadoPagoError(response.status, detail);
  }
  return response.json() as Promise<T>;
}

/** Every caller uses the same provider verification and transactional update. */
export async function syncSubscription(preapprovalId: string) {
  const payload = await mercadopago<unknown>(`preapproval/${encodeURIComponent(preapprovalId)}`);
  const { data: sub, error } = await supabaseAdmin.from("crm_plan_subscriptions")
    .select("id, plan, user_id, status, mp_preapproval_id, plan_change_at").eq("mp_preapproval_id", preapprovalId).maybeSingle();
  if (error) throw error;
  if (!sub) return null;
  let pre;
  try {
    pre = verifiedSubscription(payload, sub.plan as PaidPlanId);
  } catch (error) {
    // A failed/ambiguous switch may leave the provider on the old price.
    // Still record its status (especially cancellation), without granting the target.
    if (!sub.plan_change_at) throw error;
    pre = verifiedSubscription(payload, sub.plan === "agente" ? "comando" : "agente");
  }
  if (pre.id !== preapprovalId || pre.external_reference !== sub.id) throw new Error("Assinatura não corresponde à conta.");
  if (sub.plan_change_at && pre.status === "authorized" && sub.status !== "cancelled"
    && pre.auto_recurring.transaction_amount === PLAN_PRICES_BRL[sub.plan as PaidPlanId]) {
    // Search by this subscription's stored reference, then fetch each payment independently.
    const payments = await mercadopago<{ results: { id: number | string }[] }>(
      `v1/payments/search?external_reference=${encodeURIComponent(sub.id)}&sort=date_created&criteria=desc&limit=100`,
    );
    for (const candidate of payments.results) {
      if (!/^\d+$/.test(String(candidate.id))) continue;
      const payment = await mercadopago<{ external_reference?: string }>(`v1/payments/${candidate.id}`);
      if (payment.external_reference !== sub.id || !hasPaidPlanChange(payment, sub.plan as PaidPlanId, sub.plan_change_at)) continue;
      const confirmed = await supabaseAdmin.rpc("crm_confirm_subscription_plan_change", {
        _id: sub.id, _mp_id: pre.id, _plan: sub.plan, _changed_at: sub.plan_change_at,
        _paid_until: pre.paidUntil ?? "1970-01-01T00:00:00.000Z",
      });
      if (confirmed.error) throw confirmed.error;
      // A stale snapshot must not apply a concurrent or cancelled change.
      return { status: sub.status === "cancelled" ? "cancelled" : pre.status };
    }
  }
  const { error: applyError } = await supabaseAdmin.rpc("crm_apply_subscription", {
    _id: sub.id, _mp_id: pre.id, _status: pre.status, _paid_until: pre.paidUntil ?? "1970-01-01T00:00:00.000Z",
  });
  if (applyError) throw applyError;
  return { status: sub.status === "cancelled" ? "cancelled" : pre.status };
}

/** Rotating recovery batch: successful syncs update updated_at, so later runs take the next oldest rows. */
export async function subscriptionRecoveryIds() {
  const { data, error } = await supabaseAdmin.from("crm_plan_subscriptions").select("id, mp_preapproval_id")
    .not("mp_preapproval_id", "is", null).order("updated_at").order("id").limit(200);
  if (error) throw error;
  return data ?? [];
}
