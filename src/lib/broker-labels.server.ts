import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { readAllPages } from "@/lib/paginated-reads.server";

/** Workspace members get labels, never the private broker record. */
export function readBrokerLabels(client: SupabaseClient<Database>, workspaceId: string) {
  return readAllPages((from, to) => client.rpc("crm_broker_labels", { _workspace_id: workspaceId }).range(from, to));
}