import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { DEFAULT_CONTEXT_ITEMS, DEFAULT_LISTS, LIST_CATEGORIES } from "@/lib/crm-constants";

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
): Promise<{ ok: true; ownerId: string; keyId: string } | { ok: false; response: Response }> {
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
    .select("id, owner_id, is_active, request_count")
    .eq("key_hash", hash)
    .maybeSingle();

  if (error || !keyRow) {
    return { ok: false, response: apiJson({ error: "Chave de API inválida" }, 401) };
  }
  if (!keyRow.is_active) {
    return { ok: false, response: apiJson({ error: "Chave de API desativada" }, 403) };
  }

  await supabaseAdmin
    .from("crm_api_keys")
    .update({
      request_count: Number(keyRow.request_count ?? 0) + 1,
      last_used_at: new Date().toISOString(),
    })
    .eq("id", keyRow.id);

  return { ok: true, ownerId: keyRow.owner_id, keyId: keyRow.id };
}

export async function ensureOwnerDefaultsServer(ownerId: string): Promise<void> {
  const [{ count: listCount }, { count: ctxCount }] = await Promise.all([
    supabaseAdmin.from("crm_list_options").select("id", { count: "exact", head: true }).eq("owner_id", ownerId),
    supabaseAdmin.from("crm_context_items").select("id", { count: "exact", head: true }).eq("owner_id", ownerId),
  ]);

  if ((listCount ?? 0) === 0) {
    const rows: Array<{ owner_id: string; category: string; label: string; sort_order: number }> = [];
    for (const cat of LIST_CATEGORIES) {
      const items = DEFAULT_LISTS[cat.key];
      items.forEach((label, idx) => {
        rows.push({ owner_id: ownerId, category: cat.key, label, sort_order: idx });
      });
    }
    await supabaseAdmin.from("crm_list_options").upsert(rows, { onConflict: "owner_id,category,label" });
  }

  if ((ctxCount ?? 0) === 0) {
    const rows = DEFAULT_CONTEXT_ITEMS.map((item, idx) => ({
      owner_id: ownerId,
      field_key: item.field_key,
      label: item.label,
      value: item.value,
      sort_order: idx,
    }));
    await supabaseAdmin.from("crm_context_items").upsert(rows, { onConflict: "owner_id,field_key" });
  }
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}