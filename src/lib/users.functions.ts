import { planLimitMessage } from "@/lib/plans";
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { brokerInputSchema, type BrokerInput } from "@/lib/broker";
import { getWorkspaceAccess, WORKSPACE_MEMBER_ROLES } from "@/lib/workspace-access";
import { readAllPages } from "@/lib/paginated-reads.server";

const workspaceId = z.string().uuid();
const memberRoleSchema = z.enum(WORKSPACE_MEMBER_ROLES);
const inviteUserSchema = z.object({
  workspaceId,
  email: z.string().trim().email("Informe um e-mail válido.").max(254).transform((email) => email.toLowerCase()),
  role: memberRoleSchema,
  broker: brokerInputSchema.nullable().default(null),
});

type Client = SupabaseClient<Database>;
type Member = Database["public"]["Tables"]["crm_workspace_members"]["Row"];

async function requireOwner(client: Client, id: string) {
  const { data: role, error } = await client.rpc("crm_workspace_role", { _workspace_id: id });
  if (error || !role || !getWorkspaceAccess(role).isOwner) throw new Error("Somente o proprietário pode gerenciar usuários.");
}

function emailPattern(email: string) {
  return email.replace(/([\\%_])/g, "\\$1");
}

async function findBroker(client: Client, id: string, email: string) {
  const { data, error } = await client.from("crm_brokers").select("*").eq("workspace_id", id).ilike("email", emailPattern(email)).order("created_at").limit(1).maybeSingle();
  if (error) throw new Error("Não foi possível localizar o cadastro comercial.");
  return data;
}

async function saveBroker(client: Client, id: string, member: Member, broker: BrokerInput) {
  const values = {
    name: broker.name,
    email: member.email.toLowerCase(),
    phone: broker.phone,
    creci: broker.creci,
    job_title: broker.job_title,
    user_id: member.user_id,
    active: broker.active,
    auto_assign: broker.active && broker.auto_assign,
  };
  const existing = await findBroker(client, id, member.email);
  const query = existing
    ? client.from("crm_brokers").update(values).eq("workspace_id", id).eq("id", existing.id)
    : client.from("crm_brokers").insert({ ...values, workspace_id: id });
  const { data, error } = await query.select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

async function deactivateBroker(client: Client, id: string, email: string) {
  const { error } = await client.from("crm_brokers").update({ active: false, auto_assign: false }).eq("workspace_id", id).ilike("email", emailPattern(email));
  if (error) throw new Error(error.message);
}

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

    const [members, brokers] = await Promise.all([
      readAllPages((from, to) => supabase.from("crm_workspace_members").select("*").eq("workspace_id", data.workspaceId).order("invited_at", { ascending: false }).order("id").range(from, to)),
      readAllPages((from, to) => supabase.from("crm_brokers").select("*").eq("workspace_id", data.workspaceId).order("created_at").order("id").range(from, to)),
    ]).catch(() => { throw new Error("Não foi possível carregar os usuários."); });
    const users = members.map((user) => ({ ...user, broker: brokers.find((broker) => broker.email.toLowerCase() === user.email.toLowerCase()) ?? null }));
    return { access, users };
  });

export const inviteCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => inviteUserSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, claims } = context;
    await requireOwner(supabase, data.workspaceId);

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
      throw new Error(planLimitMessage(error.message) ?? error.message);
    }
    if (data.broker) {
      try {
        await saveBroker(supabase, data.workspaceId, invited, data.broker);
      } catch (error) {
        await supabase.from("crm_workspace_members").delete().eq("workspace_id", data.workspaceId).eq("id", invited.id);
        throw error;
      }
    }
    return invited;
  });

export const updateCrmUserRoleFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), role: memberRoleSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context.supabase, data.workspaceId);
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

export const updateCrmUserBrokerFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid(), broker: brokerInputSchema.nullable() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context.supabase, data.workspaceId);
    const { data: member, error } = await context.supabase.from("crm_workspace_members").select("*").eq("workspace_id", data.workspaceId).eq("id", data.id).single();
    if (error || !member) throw new Error("Usuário não encontrado.");
    if (!data.broker) {
      await deactivateBroker(context.supabase, data.workspaceId, member.email);
      return { broker: null };
    }
    return { broker: await saveBroker(context.supabase, data.workspaceId, member, data.broker) };
  });

export const removeCrmUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId, id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context.supabase, data.workspaceId);
    const { error } = await context.supabase.from("crm_workspace_members").delete().eq("workspace_id", data.workspaceId).eq("id", data.id);
    if (error) throw new Error("Não foi possível remover o usuário. Verifique sua permissão.");
    return { deleted: true, id: data.id };
  });
