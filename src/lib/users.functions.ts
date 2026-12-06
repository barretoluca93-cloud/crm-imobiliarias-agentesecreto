import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getWorkspaceAccess, WORKSPACE_MEMBER_ROLES } from "@/lib/workspace-access";

const workspaceId = z.string().uuid();
const memberRoleSchema = z.enum(WORKSPACE_MEMBER_ROLES);
const inviteUserSchema = z.object({
  workspaceId,
  email: z.string().trim().email("Informe um e-mail válido.").max(254).transform((email) => email.toLowerCase()),
  role: memberRoleSchema,
});

export const getWorkspaceUsersFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error: claimError } = await supabase.rpc("claim_crm_invitations");
    if (claimError) throw new Error("Não foi possível ativar seu convite.");

    const { data: role, error: roleError } = await supabase.rpc("crm_workspace_role", { _workspace_id: data.workspaceId });
    if (roleError || !role) throw new Error("Você não tem acesso a este empreendimento.");
    const access = getWorkspaceAccess(role);
    if (!access.isOwner) return { access, users: [] };

    const { data: users, error } = await supabase
      .from("crm_workspace_members")
      .select("*")
      .eq("workspace_id", data.workspaceId)
      .order("invited_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível carregar os usuários.");
    return { access, users: users ?? [] };
  });

export const inviteCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => inviteUserSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, claims } = context;
    const { data: role, error: roleError } = await supabase.rpc("crm_workspace_role", { _workspace_id: data.workspaceId });
    if (roleError || !role || !getWorkspaceAccess(role).isOwner) {
      throw new Error("Somente o proprietário pode cadastrar usuários.");
    }

    const currentEmail = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
    if (data.email === currentEmail) throw new Error("Sua conta já possui acesso a este CRM.");

    const { data: ownerId, error: ownerError } = await supabase.rpc("crm_workspace_owner_id", { _workspace_id: data.workspaceId });
    if (ownerError || !ownerId) throw new Error("Não foi possível identificar o empreendimento.");

    const { data: invited, error } = await supabase
      .from("crm_workspace_members")
      .insert({ workspace_id: data.workspaceId, owner_id: ownerId, email: data.email, role: data.role, status: "pending" })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("Este e-mail já foi cadastrado neste empreendimento.");
      throw new Error(error.message);
    }
    return invited;
  });

export const updateCrmUserRoleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), role: memberRoleSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("crm_workspace_members")
      .update({ role: data.role })
      .eq("workspace_id", data.workspaceId)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error("Não foi possível alterar o perfil. Verifique sua permissão.");
    return updated;
  });

export const removeCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_workspace_members").delete().eq("workspace_id", data.workspaceId).eq("id", data.id);
    if (error) throw new Error("Não foi possível remover o usuário. Verifique sua permissão.");
    return { deleted: true, id: data.id };
  });
