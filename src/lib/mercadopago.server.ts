import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { PLAN_PRICES_BRL, type PaidPlanId } from "@/lib/plans";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";
export const PUBLISHED_ORIGIN = "https://digikasa-property-pilot.lovable.app";

export async function mercadopago<T = any>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connectionKey = process.env.MERCADOPAGO_CONNECTION_KEY;
  if (!lovableKey || !connectionKey) throw new Error("Mercado Pago is not configured");
  const response = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(`Mercado Pago ${path} failed [${response.status}]: ${text}`);
    const err = new Error(`Mercado Pago ${path} failed [${response.status}]`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  return response.json() as Promise<T>;
}

/** Accept the browser origin only when it is exactly one of the app's own public hosts. */
export function safeBackOrigin(origin: string | undefined) {
  try {
    const url = new URL(origin ?? "");
    if (url.protocol === "https:" && !url.host.includes("--") && url.origin === PUBLISHED_ORIGIN) return url.origin;
  } catch { /* fall through */ }
  return PUBLISHED_ORIGIN;
}

type Preapproval = {
  id: string; status: string; external_reference?: string; next_payment_date?: string;
  auto_recurring?: { transaction_amount?: number; currency_id?: string };
};

/** Fetch the subscription from Mercado Pago and apply it to the app. Safe to run repeatedly. */
export async function syncSubscription(preapprovalId: string) {
  const pre = await mercadopago<Preapproval>(`preapproval/${encodeURIComponent(preapprovalId)}`);
  const ref = pre.external_reference ?? "";
  if (!/^[0-9a-f-]{36}$/.test(ref)) return null;
  const { data: sub } = await supabaseAdmin.from("crm_plan_subscriptions").select("*").eq("id", ref).maybeSingle();
  if (!sub) return null;
  if (sub.mp_preapproval_id && sub.mp_preapproval_id !== pre.id) return sub;

  const amountOk = pre.auto_recurring?.transaction_amount === PLAN_PRICES_BRL[sub.plan as PaidPlanId] && pre.auto_recurring?.currency_id === "BRL";
  const status = ["authorized", "paused", "cancelled"].includes(pre.status) ? pre.status : "pending";
  const paidUntil = status === "authorized" && pre.next_payment_date ? pre.next_payment_date : sub.paid_until;
  const { data: updated } = await supabaseAdmin.from("crm_plan_subscriptions")
    .update({ status, mp_preapproval_id: pre.id, paid_until: paidUntil, updated_at: new Date().toISOString() })
    .eq("id", sub.id).select("*").single();

  if (status === "authorized" && amountOk) {
    // A newer active subscription replaces older ones; cancel those at Mercado Pago so the buyer isn't charged twice.
    await supabaseAdmin.from("crm_account_plans").upsert({ user_id: sub.user_id, plan: sub.plan }, { onConflict: "user_id" });
    const { data: others } = await supabaseAdmin.from("crm_plan_subscriptions").select("id, mp_preapproval_id")
      .eq("user_id", sub.user_id).neq("id", sub.id).in("status", ["authorized", "paused"]);
    for (const o of others ?? []) {
      if (o.mp_preapproval_id) await mercadopago(`preapproval/${o.mp_preapproval_id}`, { method: "PUT", body: { status: "cancelled" } }).catch(() => null);
      await supabaseAdmin.from("crm_plan_subscriptions").update({ status: "cancelled", paid_until: new Date().toISOString() }).eq("id", o.id);
    }
  } else if (status !== "pending") {
    await expireIfDue(sub.user_id);
  }
  return updated;
}

/** Drop the account to Recruta when no subscription still covers today. */
export async function expireIfDue(userId: string) {
  const { data: subs } = await supabaseAdmin.from("crm_plan_subscriptions").select("status, paid_until").eq("user_id", userId);
  const now = Date.now();
  const covered = (subs ?? []).some((s) => s.status === "authorized" || (s.paid_until && new Date(s.paid_until).getTime() > now));
  if (!covered && (subs ?? []).some((s) => s.status !== "pending")) {
    await supabaseAdmin.from("crm_account_plans").upsert({ user_id: userId, plan: "recruta" }, { onConflict: "user_id" });
  }
}
