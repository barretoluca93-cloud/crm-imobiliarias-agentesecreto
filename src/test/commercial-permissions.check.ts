// Executes real authorization checks using disposable accounts only.
// KEEP_COMMERCIAL_FIXTURE=1 retains the fixture for an interface check.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";

const dir = "/tmp/browser/commercial-permissions", fixturePath = `${dir}/fixture.json`;
type Fixture = { ownerId: string; editorId: string; ownerEmail: string; editorEmail: string; password: string; workspaceId: string; leadId: string; visitId: string; pipelineId: string };
async function cleanup(fixture: Fixture) {
  for (const id of [fixture.editorId, fixture.ownerId]) {
    const user = await admin.auth.admin.getUserById(id);
    assert(user.data.user?.email?.startsWith("agent-test+commercial-"));
    const workspaces = await admin.from("crm_workspaces").select("id").eq("owner_id", id);
    assert(!workspaces.error);
    for (const workspace of workspaces.data ?? []) {
      const result = await admin.from("crm_workspaces").delete().eq("id", workspace.id).eq("owner_id", id);
      assert(!result.error);
    }
    assert(!(await admin.auth.admin.deleteUser(id)).error);
  }
  await unlink(fixturePath).catch(() => {});
}
let old: Fixture | null = null;
try { old = JSON.parse(await readFile(fixturePath, "utf8")) as Fixture; } catch { /* No retained fixture. */ }
if (old) {
  await cleanup(old);
  console.log("Removed disposable commercial permission fixtures.");
} else {
  const suffix = crypto.randomUUID(), password = crypto.randomUUID() + "aA9!";
  const ownerEmail = `agent-test+commercial-owner-${suffix}@example.com`, editorEmail = `agent-test+commercial-editor-${suffix}@example.com`;
  const ownerAccount = await admin.auth.admin.createUser({ email: ownerEmail, password, email_confirm: true });
  assert(!ownerAccount.error && ownerAccount.data.user);
  const ownerId = ownerAccount.data.user.id;
  const editorAccount = await admin.auth.admin.createUser({ email: editorEmail, password, email_confirm: true });
  assert(!editorAccount.error && editorAccount.data.user);
  const editorId = editorAccount.data.user.id;
  const workspace = await admin.from("crm_workspaces").insert({ owner_id: ownerId, name: "Permissões comerciais temporárias" }).select("id").single();
  assert(!workspace.error && workspace.data);
  const workspaceId = workspace.data.id;
  const membership = await admin.from("crm_workspace_members").insert({ owner_id: ownerId, workspace_id: workspaceId, user_id: editorId, email: editorEmail, role: "editor", status: "active" });
  assert(!membership.error);
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  assert(url && key);
  async function login(email: string): Promise<SupabaseClient<Database>> {
    assert(url && key);
    const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    assert(!(await client.auth.signInWithPassword({ email, password })).error);
    return client;
  }
  const owner = await login(ownerEmail), editor = await login(editorEmail);
  const pipeline = await owner.from("crm_pipelines").insert({ workspace_id: workspaceId, name: "Funil protegido", purpose: "Venda", stages: ["Novo lead", "Fechado", "Perdido"], won_stage: "Fechado", lost_stage: "Perdido" }).select("id").single();
  assert(!pipeline.error && pipeline.data);
  const pipelineId = pipeline.data.id;
  const input = { workspace_id: workspaceId, owner_id: ownerId, seq_num: 0, nome: "Cliente permissões", pipeline_id: pipelineId, etapa_funil: "Novo lead" };
  const lead = await editor.from("crm_leads").insert(input).select("id").single();
  assert(!lead.error && lead.data, "Editor may create ordinary leads.");
  const leadId = lead.data.id;
  const visit = await editor.from("crm_activities").insert({ workspace_id: workspaceId, title: "Visita protegida", activity_type: "Visita", status: "Pendente", starts_at: "2026-12-11T10:00:00Z", lead_id: leadId }).select("id").single();
  assert(!visit.error && visit.data);
  const visitId = visit.data.id;
  const fixture = { ownerId, editorId, ownerEmail, editorEmail, password, workspaceId, leadId, visitId, pipelineId };
  await mkdir(dir, { recursive: true });
  await writeFile(fixturePath, JSON.stringify(fixture), { mode: 0o600 });
  try {
    assert.equal((await editor.from("crm_leads").update({ etapa_funil: "Fechado" }).eq("id", leadId)).error?.code, "42501", "Editors cannot close sales.");
    assert.equal((await editor.from("crm_leads").update({ valor_proposta: 999999 }).eq("id", leadId)).error?.code, "42501", "Editors cannot inflate proposal values.");
    assert.equal((await editor.from("crm_leads").insert({ ...input, nome: "Venda inventada", etapa_funil: "Fechado" })).error?.code, "42501", "Editors cannot insert completed sales.");
    assert.equal((await editor.from("crm_leads").insert({ ...input, pipeline_id: null, etapa_funil: "Venda concluída" })).error?.code, "42501", "Legacy won stage is protected too.");
    assert(!(await editor.from("crm_leads").update({ historico: "Contato cotidiano" }).eq("id", leadId)).error, "Daily lead editing remains available.");
    assert(!(await owner.from("crm_leads").update({ etapa_funil: "Fechado", valor_proposta: 500000 }).eq("id", leadId)).error, "Owners can close sales and record values.");
    assert.equal((await editor.from("crm_leads").update({ pipeline_id: null }).eq("id", leadId)).error?.code, "42501", "Editors cannot reclassify a settled sale.");
    assert.equal((await editor.from("crm_leads").delete().eq("id", leadId)).error?.code, "42501", "Editors cannot remove settled sales.");
    const unchanged = await editor.from("crm_leads").select("etapa_funil,valor_proposta").eq("id", leadId).single();
    assert.deepEqual(unchanged.data, { etapa_funil: "Fechado", valor_proposta: 500000 });

    assert.equal((await editor.from("crm_activities").update({ status: "Concluída" }).eq("id", visitId)).error?.code, "42501", "Editors cannot complete visits.");
    assert.equal((await editor.from("crm_activities").insert({ workspace_id: workspaceId, title: "Visita inventada", activity_type: "Visita", status: "Concluída", starts_at: "2026-12-11T10:00:00Z" })).error?.code, "42501", "Editors cannot insert completed visits.");
    assert.equal((await editor.rpc("crm_mutate_record", { _workspace_id: workspaceId, _table: "crm_activities", _action: "update", _id: visitId, _payload: { status: "Concluída" } })).error?.code, "42501", "The shared write function cannot bypass visit approval.");
    assert(!(await editor.from("crm_activities").update({ notes: "Preparação" }).eq("id", visitId)).error);
    assert(!(await owner.from("crm_activities").update({ status: "Concluída" }).eq("id", visitId)).error, "Owners can complete visits.");
    assert.equal((await editor.from("crm_activities").update({ starts_at: "2026-12-15T10:00:00Z" }).eq("id", visitId)).error?.code, "42501", "Editors cannot shift completed visits into another report period.");
    assert.equal((await editor.from("crm_activities").update({ activity_type: "Tarefa" }).eq("id", visitId)).error?.code, "42501", "Editors cannot reclassify completed visits.");
    assert.equal((await editor.from("crm_activities").delete().eq("id", visitId)).error?.code, "42501");
    assert(!(await editor.from("crm_activities").insert({ workspace_id: workspaceId, title: "Tarefa cotidiana", activity_type: "Tarefa", status: "Concluída", starts_at: "2026-12-11T10:00:00Z" })).error, "Non-visit task completion remains available.");

    assert.equal((await editor.from("crm_pipelines").update({ won_stage: "Novo lead" }).eq("id", pipelineId)).error?.code, "42501", "Editors cannot redefine won stages.");
    assert.equal((await editor.rpc("crm_mutate_record", { _workspace_id: workspaceId, _table: "crm_pipelines", _action: "update", _id: pipelineId, _payload: { won_stage: "Novo lead" } })).error?.code, "42501");
    assert.equal((await editor.from("crm_pipelines").delete().eq("id", pipelineId)).error?.code, "42501", "Deleting a pipeline cannot bypass won-stage protection.");
    assert.equal((await editor.from("crm_pipelines").insert({ workspace_id: workspaceId, name: "Funil inventado", purpose: "Venda", won_stage: "Novo lead" })).error?.code, "42501");
    assert(!(await editor.from("crm_pipelines").update({ name: "Funil protegido atualizado" }).eq("id", pipelineId)).error, "Unrelated pipeline edits remain available.");
    assert(!(await owner.from("crm_pipelines").update({ won_stage: "Fechado" }).eq("id", pipelineId)).error);
    const property = await owner.from("crm_properties").insert({ workspace_id: workspaceId, code: "PERM-1", title: "Unidade temporária" }).select("id").single();
    assert(!property.error && property.data);
    const nested = await editor.from("crm_proposals").insert({ workspace_id: workspaceId, lead_id: leadId, property_id: property.data.id, title: "Tentativa indireta", status: "Enviada", offered_value: 999999, valid_until: "2026-12-20" });
    assert.equal(nested.error?.code, "42501", "Proposal triggers cannot bypass value protection.");
    const finalLead = await owner.from("crm_leads").select("etapa_funil,valor_proposta").eq("id", leadId).single();
    assert.deepEqual(finalLead.data, { etapa_funil: "Fechado", valor_proposta: 500000 });
    const finalVisit = await owner.from("crm_activities").select("status,starts_at").eq("id", visitId).single();
    assert.equal(finalVisit.data?.status, "Concluída");
    assert.equal(Date.parse(finalVisit.data?.starts_at ?? ""), Date.parse("2026-12-11T10:00:00Z"));
    console.log("Verified owner/editor rules for sales, values, completed visits, winning stages, direct writes, shared writes and nested proposal triggers; settled fixtures unchanged.");
    // Reset only temporary fixtures for the interactive test.
    assert(!(await owner.from("crm_leads").update({ etapa_funil: "Novo lead", closed_at: null, valor_proposta: null }).eq("id", leadId)).error);
    assert(!(await owner.from("crm_activities").update({ status: "Pendente", completed_at: null }).eq("id", visitId)).error);
  } finally {
    if (process.env["KEEP_COMMERCIAL_FIXTURE"] !== "1") await cleanup(fixture);
  }
}