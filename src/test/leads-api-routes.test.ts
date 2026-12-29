import { beforeEach, describe, expect, it, vi } from "vitest";
import { completeLeadPayload } from "./fixtures/leads-api";

type Row = Record<string, unknown>;
const mocks = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));

/** In-memory crm_leads with only the query steps the lead routes use. */
const db = vi.hoisted(() => ({
  from: () => {
    let result = () => mocks.rows;
    const filters: [string, unknown][] = [];
    const matching = () => result().filter((row) => filters.every(([k, v]) => row[k] === v));
    const pick = (columns: string, rows: Record<string, unknown>[]) =>
      columns === "*" ? rows : rows.map((row) => Object.fromEntries(columns.split(",").map((c) => [c.trim(), row[c.trim()]])));
    let columns = "*";
    const read = () => pick(columns, matching());
    const query = {
      select: (value: string) => ((columns = value), query),
      eq: (key: string, value: unknown) => (filters.push([key, value]), query),
      order: () => query,
      range: () => query,
      insert: (input: Record<string, unknown>) => {
        const n = mocks.rows.length + 1;
        const row = {
          ...input, id: `c0000000-0000-4000-8000-00000000000${n}`, seq_num: n, code: `STJ-000${n}`, phone_normalized: input["whatsapp"],
          first_contact_at: null, closed_at: null, created_at: "2026-12-20T12:00:00Z", updated_at: "2026-12-20T12:00:00Z",
        };
        mocks.rows.push(row);
        result = () => [row];
        return query;
      },
      update: (patch: Record<string, unknown>) => {
        const all = result;
        result = () => all().map((row) => (filters.every(([k, v]) => row[k] === v) ? Object.assign(row, patch) : row));
        return query;
      },
      single: async () => ({ data: read()[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: read()[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => void) => { const data = read(); resolve({ data, error: null, count: data.length }); },
    };
    return query;
  },
}));

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@/lib/webhooks.server", () => ({ startPendingDeliveries: vi.fn() }));
vi.mock("@/lib/pipeline-outcomes.server", () => ({ loadPipelineOutcomes: async () => [] }));
vi.mock("@/lib/api-auth.server", () => ({
  authenticateApiRequest: async () => ({ ok: true, db, workspaceId: "w1", ownerId: "o1" }),
  apiJson: (body: unknown, status = 200) => Response.json(body, { status }),
  isUuid: (value: string) => value.length === 36,
}));

import { Route as Collection } from "@/routes/api/public/v1/leads";
import { Route as Item } from "@/routes/api/public/v1/leads.$id";

const id = "b0000000-0000-4000-8000-000000000001";
const payload = completeLeadPayload({ property_id: id, broker_id: id, pipeline_id: id });
const AUTOMATIC = [
  "id", "owner_id", "workspace_id", "seq_num", "code", "created_at", "updated_at", "phone_normalized", "first_contact_at", "closed_at",
  "dias_sem_contato", "alerta_followup",
];

async function call(method: string, key?: string, body?: unknown) {
  const route = (key ? Item : Collection) as unknown as { options: { server: { handlers: Record<string, (ctx: unknown) => Promise<Response>> } } };
  const request = new Request(`https://crm.example/api/public/v1/leads${key ? `/${key}` : ""}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  const response = await route.options.server.handlers[method]!({ request, params: { id: key } });
  expect(response.ok).toBe(true);
  return ((await response.json()) as { data: unknown }).data;
}
function expectComplete(row: unknown, expected: Row = payload) {
  expect(row).toMatchObject(expected);
  for (const field of AUTOMATIC) expect(row).toHaveProperty(field);
}

describe("Every lead field through each API method", () => {
  beforeEach(() => { mocks.rows.length = 0; });

  it("POST saves and returns every field, one lead or a batch", async () => {
    expectComplete(await call("POST", undefined, payload));
    const batch = (await call("POST", undefined, [payload, payload])) as Row[];
    expect(batch).toHaveLength(2);
    batch.forEach((row) => expectComplete(row));
  });
  it("GET returns every field in the list, by id and by code", async () => {
    const created = (await call("POST", undefined, payload)) as { id: string; code: string };
    expectComplete(((await call("GET")) as Row[])[0]);
    expectComplete(await call("GET", created.id));
    expectComplete(await call("GET", created.code));
  });
  it.each(["PUT", "PATCH"])("%s changes every field and keeps the ones not sent", async (method) => {
    const created = (await call("POST", undefined, { nome: "Ana" })) as { id: string };
    expectComplete(await call(method, created.id, payload));
    expectComplete(await call(method, created.id, { temperatura: "Frio" }), { ...payload, temperatura: "Frio" });
  });
});
