import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

/** Service client tagged with the API key so the audit trigger records API changes and which key made them. */
function apiDbClient(keyId: string): SupabaseClient<Database> {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"]!;
  const opaque = key.startsWith("sb_secret_") || key.startsWith("sb_publishable_");
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { "x-crm-api-key": keyId },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const API_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
  "Cache-Control": "no-store",
};

export function apiOptionsResponse(): Response {
  return new Response(null, { status: 204, headers: API_CORS_HEADERS });
}

export function apiJson(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...API_CORS_HEADERS,
    },
  });
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateRawApiKey(): { rawKey: string; prefix: string } {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const rawKey = `sk_stj_${hex}`;
  return { rawKey, prefix: `${rawKey.slice(0, 14)}...` };
}

export function extractApiKey(request: Request): string | null {
  const xKey = request.headers.get("x-api-key")?.trim();
  if (xKey) return xKey;
  const auth = request.headers.get("authorization")?.trim();
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim() || null;
  }
  return null;
}

export async function authenticateApiRequest(
  request: Request,
): Promise<{ ok: true; ownerId: string; workspaceId: string; keyId: string; db: SupabaseClient<Database> } | { ok: false; response: Response }> {
  const rawKey = extractApiKey(request);
  if (!rawKey) {
    return {
      ok: false,
      response: apiJson(
        {
          error: "Chave de API ausente",
          hint: "Envie Authorization: Bearer sk_stj_... ou X-API-Key: sk_stj_...",
        },
        401,
      ),
    };
  }

  const hash = await sha256Hex(rawKey);
  const { data: keyRow, error } = await supabaseAdmin
    .from("crm_api_keys")
    .select("id, owner_id, workspace_id, is_active, request_count")
    .eq("key_hash", hash)
    .maybeSingle();

  if (error || !keyRow) {
    return { ok: false, response: apiJson({ error: "Chave de API inválida" }, 401) };
  }
  if (!keyRow.is_active) {
    return { ok: false, response: apiJson({ error: "Chave de API desativada" }, 403) };
  }
  if (!keyRow.workspace_id) {
    return { ok: false, response: apiJson({ error: "Chave de API sem empreendimento vinculado" }, 403) };
  }

  // The API writes with elevated privileges, so the key must belong to a current owner of the workspace.
  if (!(await isCurrentWorkspaceOwner(keyRow.workspace_id, keyRow.owner_id))) {
    return { ok: false, response: apiJson({ error: "Chave de API sem permissão de Proprietário" }, 403) };
  }

  await supabaseAdmin.rpc("record_crm_api_request", { key_id: keyRow.id });

  return { ok: true, ownerId: keyRow.owner_id, workspaceId: keyRow.workspace_id, keyId: keyRow.id, db: apiDbClient(keyRow.id) };
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
async function isCurrentWorkspaceOwner(workspaceId: string, userId: string): Promise<boolean> {
  const { data: ws } = await supabaseAdmin.from("crm_workspaces").select("owner_id").eq("id", workspaceId).maybeSingle();
  if (!ws) return false;
  if (ws.owner_id === userId) return true;
  const { data: member } = await supabaseAdmin
    .from("crm_workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("status", "active")
    .eq("role", "owner")
    .limit(1);
  return (member?.length ?? 0) > 0;
}
