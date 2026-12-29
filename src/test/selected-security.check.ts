// Real Data API regression checks. Uses disposable accounts and removes them in finally.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { supabaseAdmin as admin } from '@/integrations/supabase/client.server';
import { readBrokerLabels } from '@/lib/broker-labels.server';

function value<R extends { data: unknown; error: { message: string } | null }>(r: R): NonNullable<R['data']> {
  assert(!r.error, r.error?.message); assert(r.data); return r.data as NonNullable<R['data']>;
}
const ids: string[] = [];
const suffix = crypto.randomUUID(), password = crypto.randomUUID() + 'Aa9!';
const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'];
assert(url && key);
async function account(label: string) {
  const email = `agent-test+selected-${label}-${suffix}@example.com`;
  const user = value(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user;
  assert(user); ids.push(user.id);
  const client = createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  value(await client.auth.signInWithPassword({ email, password }));
  return { id: user.id, email, client };
}
try {
  const root = await account('root'), editor = await account('editor'), issuer = await account('issuer'), guest = await account('guest'), viewer = await account('viewer');
  const ws = value(await admin.from('crm_workspaces').select('id').eq('owner_id', root.id).single()).id;
  assert(!(await admin.from('crm_account_plans').upsert({ user_id: root.id, plan: 'comando' })).error);
  for (const [user, role] of [[editor, 'editor'], [issuer, 'owner'], [viewer, 'viewer']] as const) {
    assert(!(await admin.from('crm_workspace_members').insert({ workspace_id: ws, owner_id: root.id, user_id: user.id, email: user.email, role, status: 'active' })).error);
  }
  // Removed and demoted invitation issuers cannot grant access later.
  const invite = value(await issuer.client.from('crm_workspace_members').insert({ workspace_id: ws, owner_id: root.id, email: guest.email, role: 'viewer', status: 'pending', invited_by: root.id }).select('*').single());
  assert.equal(invite.invited_by, issuer.id, 'The caller cannot forge the invitation issuer.');
  assert(!(await root.client.from('crm_workspace_members').delete().eq('workspace_id', ws).eq('user_id', issuer.id)).error);
  assert(!(await guest.client.rpc('claim_crm_invitations')).error);
  assert.equal((await guest.client.rpc('crm_workspace_role', { _workspace_id: ws })).data, null);
  assert.equal(value(await admin.from('crm_workspace_members').select('id').eq('id', invite.id)).length, 0);
  assert(!(await admin.from('crm_workspace_members').insert({ workspace_id: ws, owner_id: root.id, user_id: issuer.id, email: issuer.email, role: 'owner', status: 'active' })).error);
  const second = value(await issuer.client.from('crm_workspace_members').insert({ workspace_id: ws, owner_id: root.id, email: guest.email, role: 'viewer', status: 'pending' }).select('id').single());
  assert(!(await root.client.from('crm_workspace_members').update({ role: 'editor' }).eq('workspace_id', ws).eq('user_id', issuer.id)).error);
  assert.equal(value(await admin.from('crm_workspace_members').select('id').eq('id', second.id)).length, 0);
  assert(!(await guest.client.rpc('claim_crm_invitations')).error);
  assert.equal((await guest.client.rpc('crm_workspace_role', { _workspace_id: ws })).data, null);
  const valid = value(await root.client.from('crm_workspace_members').insert({ workspace_id: ws, owner_id: root.id, email: guest.email, role: 'viewer', status: 'pending' }).select('id').single());
  assert(!(await guest.client.rpc('claim_crm_invitations')).error);
  assert.equal(value(await admin.from('crm_workspace_members').select('status').eq('id', valid.id).single()).status, 'active');
  console.log('PASS: invitation issuer identity, removal, demotion and legitimate activation');

  const forged = '2001-01-01T00:00:00+00:00';
  const lead = value(await editor.client.from('crm_leads').insert({ workspace_id: ws, owner_id: root.id, nome: 'Teste datas', seq_num: 0, created_at: forged, first_contact_at: forged, closed_at: forged }).select('*').single());
  assert.equal(lead.first_contact_at, null); assert.equal(lead.closed_at, null); assert.notEqual(Date.parse(lead.created_at), Date.parse(forged));
  const leadUpdate = value(await editor.client.from('crm_leads').update({ first_contact_at: forged, closed_at: forged, historico: 'Edição permitida' }).eq('id', lead.id).select('*').single());
  assert.equal(leadUpdate.first_contact_at, null); assert.equal(leadUpdate.closed_at, null); assert.equal(leadUpdate.historico, 'Edição permitida');
  const contacted = value(await editor.client.from('crm_leads').update({ etapa_funil: 'Em atendimento' }).eq('id', lead.id).select('*').single());
  assert(contacted.first_contact_at); assert.notEqual(Date.parse(contacted.first_contact_at), Date.parse(forged));
  const contactPinned = value(await editor.client.from('crm_leads').update({ first_contact_at: forged }).eq('id', lead.id).select('*').single());
  assert.equal(contactPinned.first_contact_at, contacted.first_contact_at);
  const closed = value(await root.client.from('crm_leads').update({ etapa_funil: 'Venda concluída', closed_at: forged }).eq('id', lead.id).select('*').single());
  assert(closed.closed_at); assert.notEqual(Date.parse(closed.closed_at), Date.parse(forged));
  const closePinned = value(await root.client.from('crm_leads').update({ closed_at: forged }).eq('id', lead.id).select('*').single());
  assert.equal(closePinned.closed_at, closed.closed_at);
  // A completed contact still initializes a new lead through the nested trigger.
  const fresh = value(await editor.client.from('crm_leads').insert({ workspace_id: ws, owner_id: root.id, seq_num: 0, nome: 'Teste contato automático' }).select('id').single());
  assert(!(await editor.client.from('crm_activities').insert({ workspace_id: ws, lead_id: fresh.id, title: 'Ligação', activity_type: 'Ligação', starts_at: forged, status: 'Concluída' })).error);
  const automatic = value(await editor.client.from('crm_leads').select('first_contact_at').eq('id', fresh.id).single());
  assert(automatic.first_contact_at); assert.notEqual(Date.parse(automatic.first_contact_at), Date.parse(forged));
  console.log('PASS: automatic lead timestamps and legitimate first-contact transition');

  const property = value(await editor.client.from('crm_properties').insert({ workspace_id: ws, code: 'SEC-1', title: 'Teste', created_at: forged }).select('*').single());
  assert.notEqual(Date.parse(property.created_at), Date.parse(forged));
  const propertyUpdated = value(await editor.client.from('crm_properties').update({ created_at: forged, title: 'Edição permitida' }).eq('id', property.id).select('*').single());
  assert.equal(propertyUpdated.created_at, property.created_at); assert.equal(propertyUpdated.title, 'Edição permitida');
  const proposal = value(await editor.client.from('crm_proposals').insert({ workspace_id: ws, property_id: property.id, lead_id: lead.id, title: 'Teste proposta', offered_value: 0, valid_until: '2027-01-01', created_at: forged }).select('*').single());
  assert.notEqual(Date.parse(proposal.created_at), Date.parse(forged));
  const proposalUpdated = value(await editor.client.from('crm_proposals').update({ created_at: forged, title: 'Rascunho atualizado' }).eq('id', proposal.id).select('*').single());
  assert.equal(proposalUpdated.created_at, proposal.created_at);
  const activity = value(await editor.client.from('crm_activities').insert({ workspace_id: ws, title: 'Tarefa', starts_at: new Date().toISOString(), status: 'Concluída', completed_at: forged }).select('*').single());
  assert(activity.completed_at); assert.notEqual(Date.parse(activity.completed_at), Date.parse(forged));
  const activityUpdated = value(await editor.client.from('crm_activities').update({ completed_at: forged, notes: 'Nota permitida' }).eq('id', activity.id).select('*').single());
  assert.equal(activityUpdated.completed_at, activity.completed_at);
  const reopened = value(await editor.client.from('crm_activities').update({ status: 'Pendente', completed_at: forged }).eq('id', activity.id).select('*').single());
  assert.equal(reopened.completed_at, null);
  console.log('PASS: property/proposal creation dates and activity completion dates');

  const consent = value(await root.client.from('crm_consents').insert({ workspace_id: ws, lead_id: lead.id, purpose: 'Teste', legal_basis: 'Consentimento', evidence: 'Evidência teste', status: 'Concedido', recorded_at: forged }).select('*').single());
  assert.notEqual(Date.parse(consent.recorded_at), Date.parse(forged));
  const consentUpdated = value(await root.client.from('crm_consents').update({ recorded_at: forged, evidence: 'Evidência permitida' }).eq('id', consent.id).select('*').single());
  assert.equal(consentUpdated.recorded_at, consent.recorded_at); assert.equal(consentUpdated.evidence, 'Evidência permitida');
  console.log('PASS: consent record dates cannot be backdated');

  const apiKey = value(await root.client.from('crm_api_keys').insert({ workspace_id: ws, owner_id: root.id, name: 'Teste chave', key_hash: crypto.randomUUID(), key_prefix: 'teste', request_count: 999, last_used_at: forged }).select('id,name,request_count,last_used_at').single());
  assert.equal(apiKey.request_count, 0); assert.equal(apiKey.last_used_at, null);
  assert((await root.client.from('crm_api_keys').select('key_hash').eq('id', apiKey.id)).error, 'Hash must not be selectable.');
  assert((await root.client.from('crm_api_keys').update({ request_count: 99 }).eq('id', apiKey.id)).error);
  assert((await root.client.from('crm_api_keys').update({ last_used_at: forged }).eq('id', apiKey.id)).error);
  assert(!(await root.client.from('crm_api_keys').update({ is_active: false }).eq('id', apiKey.id)).error);
  assert(!(await root.client.from('crm_api_keys').update({ is_active: true }).eq('id', apiKey.id)).error);
  assert(!(await admin.rpc('record_crm_api_request', { key_id: apiKey.id })).error);
  const counted = value(await root.client.from('crm_api_keys').select('request_count,last_used_at').eq('id', apiKey.id).single());
  assert.equal(counted.request_count, 1); assert(counted.last_used_at);
  console.log('PASS: key hash privacy, protected usage and legitimate toggle/logging');

  const broker = value(await root.client.from('crm_brokers').insert({ workspace_id: ws, name: 'Nome permitido', email: 'privado@example.com', phone: '11999999999', creci: '123' }).select('*').single());
  const assignedLead = value(await root.client.from('crm_leads').insert({ workspace_id: ws, owner_id: root.id, seq_num: 0, nome: 'Lead vinculado', broker_id: broker.id }).select('id').single());
  const editedLead = value(await editor.client.from('crm_leads').update({ historico: 'Contato cotidiano' }).eq('id', assignedLead.id).select('historico').single());
  assert.equal(editedLead.historico, 'Contato cotidiano', 'Editors can edit leads assigned to brokers.');
  const assignedTask = value(await editor.client.from('crm_activities').insert({ workspace_id: ws, lead_id: assignedLead.id, broker_id: broker.id, title: 'Tarefa vinculada', starts_at: new Date().toISOString() }).select('id').single());
  assert(!(await editor.client.from('crm_activities').update({ notes: 'Concluída pela equipe', status: 'Concluída' }).eq('id', assignedTask.id)).error, 'Editors can complete broker-linked non-visit tasks.');
  const otherWs = value(await admin.from('crm_workspaces').select('id').eq('owner_id', guest.id).single()).id;
  const otherBroker = value(await admin.from('crm_brokers').insert({ workspace_id: otherWs, name: 'Outra conta' }).select('id').single());
  const otherProperty = value(await admin.from('crm_properties').insert({ workspace_id: otherWs, code: 'OUTRO', title: 'Outra conta' }).select('id').single());
  const otherPipeline = value(await admin.from('crm_pipelines').select('id').eq('workspace_id', otherWs).limit(1).single());
  const otherLead = value(await admin.from('crm_leads').insert({ workspace_id: otherWs, owner_id: guest.id, seq_num: 0, nome: 'Outro lead' }).select('id').single());
  for (const foreignId of [{ broker_id: otherBroker.id }, { property_id: otherProperty.id }, { pipeline_id: otherPipeline.id }]) {
    const rejected = await root.client.from('crm_leads').update(foreignId).eq('id', assignedLead.id);
    assert(rejected.error?.message.includes('mesmo empreendimento'), 'Cross-workspace broker/property/pipeline links must still be rejected.');
  }
  const rejectedTask = await editor.client.from('crm_activities').insert({ workspace_id: ws, lead_id: otherLead.id, broker_id: broker.id, title: 'Vínculo inválido', starts_at: new Date().toISOString() });
  assert(rejectedTask.error?.message.includes('mesmo empreendimento'), 'Cross-workspace lead links must still be rejected.');
  console.log('PASS: broker-linked lead/task editing and cross-workspace relation rejection');
  for (const member of [editor, viewer]) {
    assert.equal(value(await member.client.from('crm_brokers').select('*').eq('workspace_id', ws)).length, 0);
    const labels = await readBrokerLabels(member.client, ws);
    assert.deepEqual(labels, [{ id: broker.id, name: 'Nome permitido', active: true }]);
    assert.equal((await readBrokerLabels(member.client, value(await admin.from('crm_workspaces').select('id').eq('owner_id', guest.id).single()).id)).length, 0);
  }
  assert.equal(value(await root.client.from('crm_brokers').select('email,phone,creci').eq('id', broker.id).single()).email, 'privado@example.com');
  console.log('PASS: broker contacts owner-only; member labels and workspace isolation preserved');
} finally {
  for (const id of ids.reverse()) {
    const user = value(await admin.auth.admin.getUserById(id)).user;
    assert(user?.email?.startsWith('agent-test+selected-'));
    const workspaces = value(await admin.from('crm_workspaces').select('id').eq('owner_id', id));
    for (const ws of workspaces) assert(!(await admin.from('crm_workspaces').delete().eq('id', ws.id)).error);
    assert(!(await admin.auth.admin.deleteUser(id)).error);
  }
  console.log('Disposable security accounts and records removed.');
}
