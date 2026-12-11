import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Every download uses the current session and Storage's workspace policy.
// Never issue reusable bearer links for private property files.
export async function downloadPrivatePropertyFile(client: SupabaseClient<Database>, path: string): Promise<Blob> {
  const { data, error } = await client.storage.from("crm-property-files").download(path, { cacheNonce: crypto.randomUUID() }, { cache: "no-store" });
  if (error || !data) throw new Error("Não foi possível abrir o arquivo. Verifique seu acesso ao empreendimento.");
  return data;
}