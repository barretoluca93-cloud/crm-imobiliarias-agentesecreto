// Real database regression check; creates only disposable agent-test accounts.
// KEEP_SECURITY_FIXTURE=1 retains them for the browser check; run again without
// that variable to clean up the fixture stored outside the project.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { downloadPrivatePropertyFile } from "@/lib/private-property-files";

const dir = "/tmp/browser/security-fixes";
const fixturePath = `${dir}/fixture.json`;
type Fixture = { ownerId: string; memberId: string; email: string; password: string; workspaceId: string; path: string };
async function cleanup(fixture: Fixture) {
  await admin.storage.from("crm-property-files").remove([fixture.path]);
  for (const id of [fixture.memberId, fixture.ownerId]) {
    const { data } = await admin.auth.admin.getUserById(id);
    assert(data.user?.email?.startsWith("agent-test+security-"));
    const { data: workspaces } = await admin.from("crm_workspaces").select("id").eq("owner_id", id);
    for (const workspace of workspaces ?? []) {
      const result = await admin.from("crm_workspaces").delete().eq("id", workspace.id).eq("owner_id", id);
      assert(!result.error);
    }
    const result = await admin.auth.admin.deleteUser(id);
    assert(!result.error);
  }
  await unlink(fixturePath).catch(() => {});
}
let old: Fixture | null = null;
try { old = JSON.parse(await readFile(fixturePath, "utf8")) as Fixture; } catch { /* No previous fixture. */ }
if (old) {
  await cleanup(old);
  console.log("Removed disposable security fixtures.");
} else {
  await mkdir(dir, { recursive: true });
  const suffix = crypto.randomUUID();
  const email = `agent-test+security-owner-${suffix}@example.com`;
  const memberEmail = `agent-test+security-member-${suffix}@example.com`;
  const password = crypto.randomUUID() + "aA9!";
  const ownerResult = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert(!ownerResult.error && ownerResult.data.user);
  const ownerId = ownerResult.data.user.id;
  const memberResult = await admin.auth.admin.createUser({ email: memberEmail, password, email_confirm: false });
  assert(!memberResult.error && memberResult.data.user);
  const memberId = memberResult.data.user.id;
  const { data: workspace, error } = await admin.from("crm_workspaces").insert({ owner_id: ownerId, name: "Verificação segurança temporária" }).select("id").single();
  assert(!error && workspace);
  const workspaceId = workspace.id;
  const invited = await admin.from("crm_workspace_members").insert({ owner_id: ownerId, workspace_id: workspaceId, email: memberEmail, role: "viewer", status: "pending" }).select("id").single();
  assert(!invited.error && invited.data);
  const inviteId = invited.data.id;
  async function status() {
    const row = await admin.from("crm_workspace_members").select("status,user_id").eq("id", inviteId).single();
    assert(!row.error && row.data);
    return row.data;
  }
  const claim = await admin.rpc("claim_crm_invitations_for_user", { _user_id: memberId, _email: memberEmail });
  assert(!claim.error);
  assert.deepEqual(await status(), { status: "pending", user_id: null }, "Unconfirmed email must not activate an invitation.");
  const spoof = await admin.rpc("claim_crm_invitations_for_user", { _user_id: ownerId, _email: memberEmail });
  assert(!spoof.error);
  assert.deepEqual(await status(), { status: "pending", user_id: null }, "Confirmed users cannot claim someone else's invitation.");
  const confirm = await admin.auth.admin.updateUserById(memberId, { email_confirm: true });
  assert(!confirm.error);
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  assert(url && key);
  const member = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const login = await member.auth.signInWithPassword({ email: memberEmail, password });
  assert(!login.error);
  const publicClaim = await member.rpc("claim_crm_invitations");
  assert(!publicClaim.error);
  assert.deepEqual(await status(), { status: "active", user_id: memberId }, "A confirmed mailbox can activate its own invitation.");
  const helperCall = await member.rpc("claim_crm_invitations_for_user", { _user_id: ownerId, _email: email });
  assert(helperCall.error, "Ordinary users must not call the privileged invitation helper.");
  const property = await admin.from("crm_properties").insert({ workspace_id: workspaceId, code: "SEC-101", title: "Imóvel de verificação" }).select("id").single();
  assert(!property.error && property.data);
  const path = `${workspaceId}/${property.data.id}/${crypto.randomUUID()}.png`;
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1cAAAAASUVORK5CYII=", "base64");
  const upload = await admin.storage.from("crm-property-files").upload(path, bytes, { contentType: "image/png" });
  assert(!upload.error);
  const file = await admin.from("crm_property_files").insert({ workspace_id: workspaceId, property_id: property.data.id, name: "seguranca.png", storage_path: path, mime_type: "image/png", size_bytes: bytes.length });
  assert(!file.error);
  const fixture = { ownerId, memberId, email, password, workspaceId, path };
  await writeFile(fixturePath, JSON.stringify(fixture), { mode: 0o600 });
  try {
    assert.equal((await downloadPrivatePropertyFile(member, path)).size, bytes.length);
    const revoke = await admin.from("crm_workspace_members").delete().eq("id", inviteId);
    assert(!revoke.error);
    await assert.rejects(downloadPrivatePropertyFile(member, path), /Verifique seu acesso/);
    console.log("Verified unconfirmed invitation rejection, spoof rejection, confirmed activation, privileged helper denial and immediate download revocation.");
  } finally {
    if (process.env["KEEP_SECURITY_FIXTURE"] !== "1") await cleanup(fixture);
  }
}