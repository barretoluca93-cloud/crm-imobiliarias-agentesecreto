import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const workspaceRemovalSchema = z.object({
  workspaceId: z.string().uuid(),
  confirmationName: z.string().min(1).max(100),
});

export async function removeWorkspace(client: SupabaseClient<Database>, input: z.infer<typeof workspaceRemovalSchema>) {
  const { data: isOwner, error: accessError } = await client.rpc("crm_workspace_is_owner", { _workspace_id: input.workspaceId });
  if (accessError || isOwner !== true) throw new Error("Somente Proprietários podem remover este empreendimento.");
  const { error } = await client.rpc("delete_crm_workspace", {
    _workspace_id: input.workspaceId,
    _confirmation_name: input.confirmationName,
  });
  if (error) throw new Error("Não foi possível remover. Confira o nome e sua permissão neste empreendimento.");
  return { deletedId: input.workspaceId };
}