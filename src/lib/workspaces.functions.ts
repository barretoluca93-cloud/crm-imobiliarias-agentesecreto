import { planLimitMessage } from "@/lib/plans";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BRAND_FONTS, LOGO_DATA_URL, LOGO_MAX_LENGTH } from "@/lib/branding";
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
  .inputValidator((input) => z.object({
    name: z.string().trim().min(2, "Informe ao menos 2 caracteres.").max(100),
    copyBrandingFrom: z.string().uuid().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: workspace, error } = await context.supabase.rpc("create_crm_workspace", { _name: data.name });
    if (error || !workspace) throw new Error(planLimitMessage(error?.message) ?? "Não foi possível criar o empreendimento.");
    const created = workspace as CrmWorkspace;
    if (data.copyBrandingFrom) {
      const { data: source } = await context.supabase.from("crm_workspaces").select("company_name, brand_primary, brand_accent, brand_logo, brand_font, branding_completed").eq("id", data.copyBrandingFrom).maybeSingle();
      if (source?.branding_completed) {
        const { data: updated } = await context.supabase.from("crm_workspaces").update(source).eq("id", created.id).select("*").maybeSingle();
        if (updated) return updated as CrmWorkspace;
      }
    }
    return created;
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

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida.");

export const saveWorkspaceBrandingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    workspaceId: z.string().uuid(),
    companyName: z.string().trim().min(2, "Informe o nome da empresa.").max(100),
    primary: hexColor,
    accent: hexColor,
    logo: z.string().max(LOGO_MAX_LENGTH, "Logo muito grande.").regex(LOGO_DATA_URL, "Use PNG, JPG ou WEBP.").nullable().optional(),
    font: z.enum(BRAND_FONTS).nullable().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("crm_workspaces")
      .update({ company_name: data.companyName, brand_primary: data.primary, brand_accent: data.accent, brand_logo: data.logo ?? null, brand_font: data.font ?? null, branding_completed: true })
      .eq("id", data.workspaceId)
      .select("*")
      .maybeSingle();
    if (error || !row) throw new Error("Não foi possível salvar a identidade visual. Somente o proprietário pode alterá-la.");
    return row as CrmWorkspace;
  });
