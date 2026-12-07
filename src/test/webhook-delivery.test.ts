import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliverWebhook } from "@/lib/webhooks.server";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
type Row = Record<string, unknown>;
let rows: Record<string, Row>;
let send: ReturnType<typeof vi.fn>;
class Query {
  private filters: [string, unknown][] = [];
  private updates: Row | null = null;
  constructor(private table: string) {}
  select() { return this; }
  eq(key: string, value: unknown) { this.filters.push([key, value]); return this; }
  update(values: Row) { this.updates = values; return this; }
  maybeSingle() { return this.result(); }
  then(resolve: (value: { data: Row | null; error: null }) => unknown, reject: (reason: unknown) => unknown) { return this.result().then(resolve, reject); }
  private async result() {
    const row = rows[this.table];
    if (!row || !this.filters.every(([key, value]) => row[key] === value)) return { data: null, error: null };
    if (this.updates) Object.assign(row, this.updates);
    return { data: { ...row }, error: null };
  }
}
beforeEach(() => {
  rows = {
    crm_webhook_deliveries: { id: "delivery", workspace_id: "workspace", endpoint_id: "endpoint", status: "Pendente", attempts: 0, next_attempt_at: "2026-01-01T00:00:00Z", payload: { record_id: "lead" } },
    crm_webhook_endpoints: { id: "endpoint", workspace_id: "workspace", url: "https://test.n8n.cloud/webhook/test", active: true },
    crm_webhook_secrets: { endpoint_id: "endpoint", signing_secret: "disposable-test-only" },
  };
  mocks.from.mockImplementation((table: string) => new Query(table));
  send = vi.fn(async () => new Response("ok", { status: 200 }));
  vi.stubGlobal("fetch", send);
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => vi.unstubAllGlobals());
describe("Durable webhook delivery", () => {
  it("leases a delivery so overlapping senders make one request", async () => {
    let finishSend: ((value: Response) => void) | undefined;
    send.mockImplementation(() => new Promise<Response>((resolve) => { finishSend = resolve; }));
    const firstSender = deliverWebhook("delivery");
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(await deliverWebhook("delivery")).toEqual({ skipped: true });
    if (!finishSend) throw new Error("The first sender did not reach the destination");
    finishSend(new Response("ok", { status: 200 }));
    await firstSender;
    expect(send).toHaveBeenCalledTimes(1);
    expect(rows["crm_webhook_deliveries"]?.["status"]).toBe("Entregue");
    expect(rows["crm_webhook_deliveries"]?.["attempts"]).toBe(1);
  });
  it("leaves an active sending lease for its existing sender", async () => {
    const delivery = rows["crm_webhook_deliveries"];
    if (!delivery) throw new Error("Missing delivery fixture");
    delivery["next_attempt_at"] = new Date(Date.now() + 120000).toISOString();
    await deliverWebhook("delivery");
    expect(send).not.toHaveBeenCalled();
  });
  it("stores failed attempts for hourly recovery", async () => {
    send.mockResolvedValue(new Response("error", { status: 500 }));
    await expect(deliverWebhook("delivery")).rejects.toThrow("HTTP 500");
    expect(rows["crm_webhook_deliveries"]?.["status"]).toBe("Falhou");
    expect(rows["crm_webhook_deliveries"]?.["response_status"]).toBe(500);
    expect(rows["crm_webhook_deliveries"]?.["attempts"]).toBe(1);
  });
});