import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { verifiedSubscription } from "@/lib/billing";
import type { PaidPlanId } from "@/lib/plans";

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
    .select("id, plan, user_id, status, mp_preapproval_id").eq("mp_preapproval_id", preapprovalId).maybeSingle();
  if (error) throw error;
  if (!sub) return null;
  const pre = verifiedSubscription(payload, sub.plan as PaidPlanId);
  if (pre.id !== preapprovalId || pre.external_reference !== sub.id) throw new Error("Assinatura não corresponde à conta.");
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
