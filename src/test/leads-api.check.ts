// End-to-end check of the actual HTTP API. Only disposable records are created and deleted.
import assert from "node:assert/strict";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import { generateRawApiKey, sha256Hex } from "@/lib/api-auth.server";
import { completeLeadPayload } from "./fixtures/leads-api";
import { leadInputSchema } from "@/lib/crm-schemas";

let ownerId: string | undefined;
let workspaceId: string | undefined;
const base = "http://localhost:8080/api/public/v1";
const { rawKey, prefix } = generateRawApiKey();
async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch(`${base}${path}`, { method, headers: { "X-API-Key": rawKey, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const result = await response.json();
  assert(response.ok, `${method} ${path}: ${response.status} ${JSON.stringify(result)}`);
  return result;
}
function verifyFields(row: Record<string, unknown>, expected: Record<string, unknown>) {
  for (const [field, value] of Object.entries(expected)) assert.deepEqual(row[field], value, `Campo perdido: ${field}`);
  for (const field of ["id", "owner_id", "workspace_id", "seq_num", "code", "created_at", "updated_at", "phone_normalized", "first_contact_at", "closed_at", "dias_sem_contato", "alerta_followup"]) assert(field in row, `GET omitiu ${field}`);
}
try {
  const created = await admin.auth.admin.createUser({ email: `agent-test+lead-api-${crypto.randomUUID()}@example.com`, password: `${crypto.randomUUID()}aA9!`, email_confirm: true });
  assert(!created.error && created.data.user, created.error?.message);
  ownerId = created.data.user.id;
  const workspace = await admin.from("crm_workspaces").select("id").eq("owner_id", ownerId).single();
  assert(!workspace.error && workspace.data, workspace.error?.message);
  workspaceId = workspace.data.id;
  const key = await admin.from("crm_api_keys").insert({ owner_id: ownerId, workspace_id: workspaceId, name: "Verificação descartável", key_hash: await sha256Hex(rawKey), key_prefix: prefix });
  assert(!key.error, key.error?.message);
  const property = await admin.from("crm_properties").insert({ workspace_id: workspaceId, code: "API-TEST", title: "Imóvel descartável" }).select("id").single();
  const broker = await admin.from("crm_brokers").insert({ workspace_id: workspaceId, name: "Corretor API teste" }).select("id").single();
  const pipeline = await admin.from("crm_pipelines").select("id").eq("workspace_id", workspaceId).limit(1).single();
  assert(property.data && broker.data && pipeline.data, "Não foi possível criar relações descartáveis");
  const payload = completeLeadPayload({ property_id: property.data.id, broker_id: broker.data.id, pipeline_id: pipeline.data.id });
  for (const [column_key, value] of Object.entries(payload.custom_fields)) {
    await api("/colunas", "POST", { label: column_key, column_key, data_type: typeof value === "number" ? "number" : column_key === "preferencia" ? "select" : column_key === "data_preferida" ? "date" : "text", ...(column_key === "preferencia" ? { selection_options: ["Casa", "Apartamento"] } : {}) });
  }
  const columns: string[] = [];
  for (let offset = 0; ; ) {
    const page = await api(`/colunas?limit=1&offset=${offset}`);
    columns.push(...page.data.map((column: { column_key: string }) => column.column_key));
    if (!page.has_more) break;
    assert(page.data.length > 0);
    offset += page.data.length;
  }
  assert.deepEqual(columns.sort(), Object.keys(payload.custom_fields).sort());
  const inserted = await api("/leads", "POST", payload);
  assert.equal(inserted.data.code, "LD-0001", "Novos leads devem usar o prefixo LD-");
  const leadId = inserted.data.id;
  const expected = leadInputSchema.parse(payload);
  verifyFields(inserted.data, expected);
  verifyFields((await api(`/leads/${leadId}`)).data, expected);
  verifyFields((await api(`/leads/${inserted.data.code}`)).data, expected);
  verifyFields((await api("/leads?limit=1")).data[0], expected);
  const putPayload = { ...payload, nome: "Lead alterado PUT", campanha_anuncio: "Campanha PUT", historico: "Histórico PUT", custom_fields: { ...payload.custom_fields, andar_desejado: 12, preferencia: "Apartamento" } };
  const updated = (await api(`/leads/${leadId}`, "PUT", putPayload)).data;
  verifyFields(updated, leadInputSchema.parse(putPayload));
  assert.equal(updated.code, inserted.data.code, "Editar um lead deve preservar seu código");
  const patched = await api(`/leads/${leadId}`, "PATCH", { custom_fields: { resumo_da_conversa: "Resumo PATCH", resolucao: null }, append_historico: "Nova interação" });
  const { resolucao: _removed, ...remaining } = putPayload.custom_fields;
  verifyFields(patched.data, { ...leadInputSchema.parse(putPayload), historico: "Histórico PUT\nNova interação", custom_fields: { ...remaining, resumo_da_conversa: "Resumo PATCH" } });
  const invalid = await fetch(`${base}/leads/${leadId}`, { method: "PATCH", headers: { "X-API-Key": rawKey, "Content-Type": "application/json" }, body: JSON.stringify({ custom_fields: { preferencia: "Não cadastrada" } }) });
  assert.equal(invalid.status, 400, "Seleção inválida deve ser rejeitada");
  const batch = await api("/leads", "POST", [{ nome: "Lote descartável", custom_fields: { profissao: "Professor" } }]);
  assert.equal(batch.data[0].code, "LD-0002", "Criação em lote deve usar o prefixo LD-");
  assert.equal(batch.data[0].custom_fields.profissao, "Professor");
  await api(`/leads/${batch.data[0].id}`, "DELETE");
  await api(`/leads/${leadId}`, "DELETE");
  for (const [method, path] of [["GET", "/leads"], ["POST", "/leads"], ["GET", "/leads/test"], ["PUT", "/leads/test"], ["PATCH", "/leads/test"], ["DELETE", "/leads/test"], ["GET", "/colunas"]] as const) {
    assert.equal((await fetch(`${base}${path}`, { method })).status, 401, `${method} exige chave`);
  }
  console.log(`API HTTP OK: ${Object.keys(payload).length} campos editáveis, 8 colunas manuais, GET lista/UUID/código, POST individual/lote, PUT, PATCH, DELETE, paginação e rejeições.`);
} finally {
  if (workspaceId) {
    const removed = await admin.from("crm_workspaces").delete().eq("id", workspaceId);
    assert(!removed.error, removed.error?.message);
  }
  if (ownerId) {
    const removed = await admin.auth.admin.deleteUser(ownerId);
    assert(!removed.error, removed.error?.message);
  }
  console.log("Registros e conta descartáveis removidos.");
}
