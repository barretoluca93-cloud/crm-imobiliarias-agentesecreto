import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getWorkspaceAccess } from "@/lib/workspace-access";

const memberRoleSchema = z.enum(["editor", "viewer"]);
const inviteUserSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido.").max(254).transform((email) => email.toLowerCase()),
  role: memberRoleSchema,
});

export const getWorkspaceUsersFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { error: claimError } = await supabase.rpc("claim_crm_invitations");
    if (claimError) throw new Error("Não foi possível ativar seu convite.");

    const { data: role, error: roleError } = await supabase.rpc("crm_workspace_role");
    if (roleError) throw new Error("Não foi possível verificar seu acesso.");
    const access = getWorkspaceAccess(role);

    if (!access.isOwner) return { access, users: [] };

    const { data: users, error } = await supabase
      .from("crm_workspace_members")
      .select("*")
      .order("invited_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível carregar os usuários.");
    return { access, users: users ?? [] };
  });

export const inviteCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => inviteUserSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const { data: role, error: roleError } = await supabase.rpc("crm_workspace_role");
    if (roleError || !getWorkspaceAccess(role ?? "").isOwner) {
      throw new Error("Somente o proprietário pode cadastrar usuários.");
    }

    const currentEmail = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
    if (data.email === currentEmail) throw new Error("Sua conta já é o proprietário deste CRM.");

    const { data: invited, error } = await supabase
      .from("crm_workspace_members")
      .insert({ owner_id: userId, email: data.email, role: data.role, status: "pending" })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("Este e-mail já foi cadastrado neste CRM.");
      throw new Error(error.message);
    }
    return invited;
  });

export const updateCrmUserRoleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), role: memberRoleSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("crm_workspace_members")
      .update({ role: data.role })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error("Não foi possível alterar o perfil. Verifique sua permissão.");
    return updated;
  });

export const removeCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("crm_workspace_members").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível remover o usuário. Verifique sua permissão.");
    return { deleted: true, id: data.id };
  });
