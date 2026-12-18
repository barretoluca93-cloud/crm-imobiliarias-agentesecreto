import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PipelineOutcomeStages } from "@/lib/crm-constants";

/** Won/lost stages of every funnel in the workspace, so API alerts and metrics match the CRM screens. */
export async function loadPipelineOutcomes(
  client: SupabaseClient<Database>,
  workspaceId: string,
): Promise<PipelineOutcomeStages[]> {
  const { data, error } = await client
    .from("crm_pipelines")
    .select("id, won_stage, lost_stage")
    .eq("workspace_id", workspaceId)
    .limit(1000);
  if (error) return [];
  return data ?? [];
}
