// Real database check: only owners save CRM branding; each person edits only their own profile.
// Creates disposable agent-test accounts and removes them at the end.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

const suffix = crypto.randomUUID();
const password = crypto.randomUUID() + "aA9!";
const ownerEmail = `agent-test+brand-owner-${suffix}@example.com`;
const editorEmail = `agent-test+brand-editor-${suffix}@example.com`;
const ids: string[] = [];
const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
assert(url && key);
async function signIn(email: string) {
  const c = createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  const r = await c.auth.signInWithPassword({ email, password });
  assert(!r.error);
  return c;
}
try {
  for (const email of [ownerEmail, editorEmail]) {
    const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert(!r.error && r.data.user); ids.push(r.data.user.id);
  }
  const [ownerId, editorId] = ids as [string, string];
  const ws = await admin.from("crm_workspaces").select("id").eq("owner_id", ownerId).limit(1).single();
  assert(!ws.error && ws.data, ws.error?.message);
  const inv = await admin.from("crm_workspace_members").insert({ owner_id: ownerId, workspace_id: ws.data.id, email: editorEmail, role: "editor", status: "pending" });
  assert(!inv.error);
  const owner = await signIn(ownerEmail), editor = await signIn(editorEmail);
  assert(!(await editor.rpc("claim_crm_invitations")).error);

  const editorSave = await editor.from("crm_workspaces").update({ company_name: "Invasor" }).eq("id", ws.data.id).select("id");
  assert(editorSave.error || !editorSave.data?.length, "Editor não pode alterar a personalização.");
  const ownerSave = await owner.from("crm_workspaces").update({ company_name: "Imobiliária Teste" }).eq("id", ws.data.id).select("id");
  assert(!ownerSave.error && ownerSave.data?.length === 1, "Proprietário altera a personalização.");
  const stored = await admin.from("crm_workspaces").select("company_name").eq("id", ws.data.id).single();
  assert.equal(stored.data?.company_name, "Imobiliária Teste");

  assert(!(await owner.from("crm_profiles").upsert({ user_id: ownerId, full_name: "Dono" })).error, "Cada pessoa salva o próprio perfil.");
  const foreign = await editor.from("crm_profiles").upsert({ user_id: ownerId, full_name: "Alterado" });
  assert(foreign.error, "Ninguém altera o perfil de outra pessoa.");
  const peek = await editor.from("crm_profiles").select("user_id").eq("user_id", ownerId);
  assert(!peek.data?.length, "Ninguém lê o perfil de outra pessoa.");
  const profile = await admin.from("crm_profiles").select("full_name").eq("user_id", ownerId).single();
  assert.equal(profile.data?.full_name, "Dono");
  void editorId;
  console.log("Branding and profile permissions OK.");
} finally {
  for (const id of ids) {
    const { data } = await admin.from("crm_workspaces").select("id").eq("owner_id", id);
    for (const w of data ?? []) await admin.from("crm_workspaces").delete().eq("id", w.id);
    await admin.auth.admin.deleteUser(id);
  }
}
