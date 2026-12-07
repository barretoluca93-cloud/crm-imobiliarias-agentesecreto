// Run only against a disposable agent-test account:
// CRM_RULES_TEST_OWNER=<test user UUID> bun src/test/commercial-db.check.ts
import assert from "node:assert/strict";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const owner = process.env["CRM_RULES_TEST_OWNER"];
if (!owner) throw new Error("CRM_RULES_TEST_OWNER must identify a disposable test account.");
const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(owner);
if (accountError || !account.user?.email?.startsWith("agent-test+")) throw new Error("Only a disposable agent-test account is permitted.");
const { data: workspace, error } = await supabaseAdmin.from("crm_workspaces").insert({ name: "Verificação comercial temporária", owner_id: owner }).select("id").single();
if (error || !workspace) throw error;
const workspaceId = workspace.id;
try {
  const input = { workspace_id: workspaceId, owner_id: owner, seq_num: 0, nome: "Teste de regra comercial" };
  const missingReason = await supabaseAdmin.from("crm_leads").insert({ ...input, etapa_funil: "Perdido" });
  assert(missingReason.error?.message.includes("motivo da perda"), "Perdido requires a loss reason.");
  const { data: lost, error: lostError } = await supabaseAdmin.from("crm_leads").insert({ ...input, etapa_funil: "Perdido", motivo_perda_pausa: "Sem interesse" }).select("id").single();
  assert(!lostError && lost, "A lost lead with a reason must be accepted.");
  const cleared = await supabaseAdmin.from("crm_leads").update({ motivo_perda_pausa: "" }).eq("id", lost.id);
  assert(cleared.error?.message.includes("motivo da perda"), "The required reason cannot be erased while the lead remains Perdido.");

  const { data: pipeline, error: pipelineError } = await supabaseAdmin.from("crm_pipelines").insert({ workspace_id: workspaceId, name: "Locação de teste", purpose: "Locação", stages: ["Novo lead", "Contrato assinado", "Sem negócio"], won_stage: "Contrato assinado", lost_stage: "Sem negócio" }).select("id").single();
  assert(!pipelineError && pipeline);
  const customLoss = await supabaseAdmin.from("crm_leads").insert({ ...input, pipeline_id: pipeline.id, etapa_funil: "Sem negócio" });
  assert(customLoss.error?.message.includes("motivo da perda"), "A customized loss stage must also require a reason.");

  const propertyInput = { workspace_id: workspaceId, code: "RULE-1", title: "Imóvel de teste" };
  const { data: property, error: propertyError } = await supabaseAdmin.from("crm_properties").insert(propertyInput).select("id").single();
  assert(!propertyError && property);
  const duplicatedProperty = await supabaseAdmin.from("crm_properties").insert(propertyInput);
  assert.equal(duplicatedProperty.error?.code, "23505", "Property codes must be unique in each workspace.");

  const { error: brokerError } = await supabaseAdmin.from("crm_brokers").insert([{ workspace_id: workspaceId, name: "Corretor A" }, { workspace_id: workspaceId, name: "Corretor B" }]);
  assert(!brokerError);
  const { data: brokers, error: brokersError } = await supabaseAdmin.from("crm_brokers").select("id").eq("workspace_id", workspaceId).order("created_at").order("id");
  assert(!brokersError && brokers?.[0] && brokers[1]);
  const enabled = await supabaseAdmin.from("crm_workspaces").update({ distribution_enabled: true, assignment_cursor: 0 }).eq("id", workspaceId);
  assert(!enabled.error);
  const assignments: (string | null)[] = [];
  for (let i = 0; i < 3; i++) {
    const { data: row, error: assignmentError } = await supabaseAdmin.from("crm_leads").insert(input).select("broker_id").single();
    assert(!assignmentError && row);
    assignments.push(row.broker_id);
  }
  assert.deepEqual(assignments, [brokers[0].id, brokers[1].id, brokers[0].id], "Automatic distribution must rotate between active brokers.");

  const { data: proposal, error: proposalError } = await supabaseAdmin.from("crm_proposals").insert({ workspace_id: workspaceId, lead_id: lost.id, property_id: property.id, title: "Proposta de teste", offered_value: 480000, valid_until: "2026-12-20", status: "Enviada" }).select("id").single();
  assert(!proposalError && proposal);
  const approved = await supabaseAdmin.from("crm_proposals").update({ status: "Aprovada" }).eq("id", proposal.id);
  assert(!approved.error);
  const { data: history, error: historyError } = await supabaseAdmin.from("crm_audit_events").select("before_data,after_data").eq("workspace_id", workspaceId).eq("record_id", proposal.id).eq("operation", "UPDATE");
  assert(!historyError);
  assert(history?.some((event) => {
    const before = event.before_data, after = event.after_data;
    return before && typeof before === "object" && !Array.isArray(before) && before["status"] === "Enviada" && after && typeof after === "object" && !Array.isArray(after) && after["status"] === "Aprovada";
  }), "Proposal approval must retain its previous and current statuses.");
  console.log("Verified required loss reasons, customized loss stages, unique property codes, round-robin distribution and proposal history.");
} finally {
  const { error: cleanupError } = await supabaseAdmin.from("crm_workspaces").delete().eq("id", workspaceId).eq("owner_id", owner);
  if (cleanupError) throw cleanupError;
}