import { planLimitMessage } from "@/lib/plans";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { removeWorkspace, workspaceRemovalSchema } from "@/lib/workspace-removal";

export type CrmWorkspace = Database["public"]["Tables"]["crm_workspaces"]["Row"];

export const listWorkspacesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { error: claimError } = await supabase.rpc("claim_crm_invitations");
    if (claimError) throw new Error("Não foi possível ativar seus convites.");
    const { data, error } = await supabase.from("crm_workspaces").select("*").order("created_at", { ascending: true });
    if (error) throw new Error("Não foi possível carregar os empreendimentos.");
    return (data ?? []) as CrmWorkspace[];
  });

export const createWorkspaceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().trim().min(2, "Informe ao menos 2 caracteres.").max(100) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: workspace, error } = await context.supabase.rpc("create_crm_workspace", { _name: data.name });
    if (error || !workspace) throw new Error(planLimitMessage(error?.message) ?? "Não foi possível criar o empreendimento.");
    return workspace as CrmWorkspace;
  });

export const deleteWorkspaceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => workspaceRemovalSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { collectPropertyPaths, removeDeletedPropertyObjects } = await import('@/lib/property-cleanup.server');
    const paths = await collectPropertyPaths(context.supabase, data.workspaceId);
    const result = await removeWorkspace(context.supabase, data);
    await removeDeletedPropertyObjects(paths);
    return result;
  });
