import { describe, expect, it, vi, beforeEach } from "vitest";
import { PLAN_PRICES_BRL } from "@/lib/plans";
import { hasPaidPlanChange, verifiedSubscription, safeBackOrigin, PUBLISHED_ORIGIN } from "@/lib/billing";

const { rpc, maybeSingle } = vi.hoisted(() => ({ rpc: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc,
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
} }));
import { syncSubscription } from "@/lib/mercadopago.server";
const id = "a0000000-0000-4000-8000-000000000001";
const payload = (overrides: Record<string, unknown> = {}) => ({
  id: "abc123", status: "authorized", external_reference: id,
  next_payment_date: "2027-01-14T12:00:00.000Z",
  auto_recurring: { transaction_amount: 97, currency_id: "BRL" }, ...overrides,
});

beforeEach(() => {
  vi.resetAllMocks();
  process.env['LOVABLE_API_KEY'] = "test-only";
  process.env['MERCADOPAGO_CONNECTION_KEY'] = "test-only";
  maybeSingle.mockResolvedValue({ data: { id, plan: "agente", status: "pending", mp_preapproval_id: "abc123" }, error: null });
  rpc.mockResolvedValue({ error: null });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload()))));
});
describe("assinaturas Mercado Pago", () => {
  it("Agente custa R$ 97 mensais e Comando R$ 297 mensais", () => {
    expect(PLAN_PRICES_BRL).toEqual({ agente: 97, comando: 297 });
  });
  it("não libera um plano com preço diferente", () => {
    expect(() => verifiedSubscription(payload({ auto_recurring: { transaction_amount: 1, currency_id: "BRL" } }), "agente")).toThrow();
  });
  it("não libera um plano em moeda diferente", () => {
    expect(() => verifiedSubscription(payload({ auto_recurring: { transaction_amount: 97, currency_id: "USD" } }), "agente")).toThrow();
  });
  it("não autoriza sem um período confirmado", () => {
    expect(() => verifiedSubscription(payload({ next_payment_date: "invalid" }), "agente")).toThrow();
  });
  it("aceita Comando apenas por 297 BRL", () => {
    expect(verifiedSubscription(payload({ auto_recurring: { transaction_amount: 297, currency_id: "BRL" } }), "comando").status).toBe("authorized");
  });
  it("usa somente o endereço publicado para voltar ao CRM", () => {
    for (const origin of ["http://localhost:8080", "https://id-preview--example.lovable.app", "https://evil.test", "https://digikasa-property-pilot.lovable.app.evil.test"]) {
      expect(safeBackOrigin(origin)).toBe(PUBLISHED_ORIGIN);
    }
  });
  it("confirma usando um único registro transacional", async () => {
    await expect(syncSubscription("abc123")).resolves.toEqual({ status: "authorized" });
    expect(rpc).toHaveBeenCalledWith("crm_apply_subscription", { _id: id, _mp_id: "abc123", _status: "authorized", _paid_until: "2027-01-14T12:00:00.000Z" });
  });
  it("não grava quando a assinatura pertence a outro registro", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload({ external_reference: "b0000000-0000-4000-8000-000000000002" })))));
    await expect(syncSubscription("abc123")).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("não trata falha de gravação como confirmação", async () => {
    rpc.mockResolvedValue({ error: new Error("write failed") });
    await expect(syncSubscription("abc123")).rejects.toThrow("write failed");
  });
  it("cancelamento não substitui o período já armazenado", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload({ status: "cancelled", next_payment_date: undefined })))));
    await syncSubscription("abc123");
    expect(rpc).toHaveBeenCalledWith("crm_apply_subscription", expect.objectContaining({ _status: "cancelled" }));
  });
});

describe("troca de plano somente após pagamento", () => {
  const changedAt = "2026-12-19T02:00:00Z";
  const payment = { status: "approved", transaction_amount: 297, currency_id: "BRL", date_approved: "2026-12-20T02:00:00Z" };
  it("não libera Comando por cobrança antiga de Agente", () => {
    expect(hasPaidPlanChange({ ...payment, transaction_amount: 97 }, "comando", changedAt)).toBe(false);
  });
  it("não reaproveita cobrança anterior à troca", () => {
    expect(hasPaidPlanChange({ ...payment, date_approved: "2026-12-18T02:00:00Z" }, "comando", changedAt)).toBe(false);
  });
  it("não libera por cobrança pendente ou moeda incorreta", () => {
    expect(hasPaidPlanChange({ ...payment, status: "pending" }, "comando", changedAt)).toBe(false);
    expect(hasPaidPlanChange({ ...payment, currency_id: "USD" }, "comando", changedAt)).toBe(false);
  });
  it("libera somente cobrança aprovada no novo valor após a troca", () => {
    expect(hasPaidPlanChange(payment, "comando", changedAt)).toBe(true);
  });
  it("não aplica o plano alvo quando ainda não há cobrança", async () => {
    maybeSingle.mockResolvedValue({ data: { id, plan: "comando", status: "authorized", mp_preapproval_id: "abc123", plan_change_at: changedAt }, error: null });
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(payload({ auto_recurring: { transaction_amount: 297, currency_id: "BRL" } }))))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] }))));
    await syncSubscription("abc123");
    expect(rpc).not.toHaveBeenCalledWith("crm_confirm_subscription_plan_change", expect.anything());
  });
  it("confirma transacionalmente uma cobrança do mesmo registro", async () => {
    maybeSingle.mockResolvedValue({ data: { id, plan: "comando", status: "authorized", mp_preapproval_id: "abc123", plan_change_at: changedAt }, error: null });
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(payload({ auto_recurring: { transaction_amount: 297, currency_id: "BRL" } }))))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ id: 123 }] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...payment, external_reference: id }))));
    await syncSubscription("abc123");
    expect(rpc).toHaveBeenCalledWith("crm_confirm_subscription_plan_change", expect.objectContaining({ _id: id, _plan: "comando", _changed_at: changedAt }));
    expect(rpc).not.toHaveBeenCalledWith("crm_apply_subscription", expect.anything());
  });
});

describe("mudança recusada pelo provedor", () => {
  it("registra cancelamento no preço anterior e preserva o período pago", async () => {
    maybeSingle.mockResolvedValue({ data: { id, plan: "comando", status: "authorized", mp_preapproval_id: "abc123", plan_change_at: "2026-12-19T02:00:00Z" }, error: null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload({ status: "cancelled" })))));
    await expect(syncSubscription("abc123")).resolves.toEqual({ status: "cancelled" });
    expect(rpc).toHaveBeenCalledWith("crm_apply_subscription", expect.objectContaining({ _status: "cancelled" }));
    expect(rpc).not.toHaveBeenCalledWith("crm_confirm_subscription_plan_change", expect.anything());
  });
  it("sincroniza o preço anterior sem conceder a mudança pendente", async () => {
    maybeSingle.mockResolvedValue({ data: { id, plan: "comando", status: "authorized", mp_preapproval_id: "abc123", plan_change_at: "2026-12-19T02:00:00Z" }, error: null });
    await syncSubscription("abc123");
    expect(rpc).not.toHaveBeenCalledWith("crm_confirm_subscription_plan_change", expect.anything());
  });
});
