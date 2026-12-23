import { z } from "zod";
import { PLAN_PRICES_BRL, type PaidPlanId } from "@/lib/plans";

export const PUBLISHED_ORIGIN = "https://digikasa-property-pilot.lovable.app";
export const preapprovalSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{1,64}$/),
  status: z.enum(["pending", "authorized", "paused", "cancelled"]),
  external_reference: z.string().uuid(),
  next_payment_date: z.string().optional(),
  auto_recurring: z.object({ transaction_amount: z.number(), currency_id: z.string() }),
});
export function safeBackOrigin(origin: string | undefined) {
  try {
    const url = new URL(origin ?? "");
    if (url.protocol === "https:" && !url.host.includes("--") && url.origin === PUBLISHED_ORIGIN) return url.origin;
  } catch { /* fall back to the published app */ }
  return PUBLISHED_ORIGIN;
}
export function verifiedSubscription(payload: unknown, plan: PaidPlanId) {
  const pre = preapprovalSchema.parse(payload);
  if (pre.auto_recurring.transaction_amount !== PLAN_PRICES_BRL[plan] || pre.auto_recurring.currency_id !== "BRL") {
    throw new Error("O valor ou a moeda da assinatura não corresponde ao plano.");
  }
  const paidUntil = pre.next_payment_date && Number.isFinite(Date.parse(pre.next_payment_date)) ? pre.next_payment_date : null;
  if (pre.status === "authorized" && !paidUntil) throw new Error("O Mercado Pago ainda não informou o período da assinatura.");
  return { ...pre, paidUntil };
}
export function billingStatusLabel(status: string) {
  return ({ pending: "Aguardando autorização", authorized: "Assinatura autorizada", paused: "Assinatura pausada", cancelled: "Assinatura cancelada" } as Record<string, string>)[status] ?? "Aguardando confirmação";
}

/** Provider-fetched payments only: old, pending or wrong-price charges cannot grant a switch. */
export function hasPaidPlanChange(payload: unknown, plan: PaidPlanId, changedAt: string): boolean {
  const payment = z.object({
    status: z.literal("approved"), transaction_amount: z.number(), currency_id: z.literal("BRL"),
    date_approved: z.string(),
  }).safeParse(payload);
  return payment.success && payment.data.transaction_amount === PLAN_PRICES_BRL[plan]
    && Number.isFinite(Date.parse(changedAt)) && Number.isFinite(Date.parse(payment.data.date_approved))
    && Date.parse(payment.data.date_approved) >= Date.parse(changedAt);
}
