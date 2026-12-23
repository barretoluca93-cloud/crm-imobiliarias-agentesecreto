import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { formatPersonName, phoneField } from "@/lib/field-rules";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type CrmProfile = { full_name: string | null; phone: string | null; avatar: string | null };

export const getMyProfileFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("crm_profiles").select("full_name, phone, avatar").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Não foi possível carregar seu perfil.");
    return (data ?? { full_name: null, phone: null, avatar: null }) as CrmProfile;
  });

export const saveMyProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    fullName: z.string().trim().max(100, "Nome muito longo.").transform(formatPersonName),
    phone: phoneField,
    avatar: z.string().max(200000, "Foto muito grande.").regex(/^data:image\/(png|jpeg|webp);base64,/, "Use PNG, JPG ou WEBP.").nullable(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const row = { user_id: context.userId, full_name: data.fullName || null, phone: data.phone || null, avatar: data.avatar, updated_at: new Date().toISOString() };
    const { data: saved, error } = await context.supabase.from("crm_profiles").upsert(row).select("full_name, phone, avatar").single();
    if (error || !saved) throw new Error("Não foi possível salvar seu perfil.");
    return saved as CrmProfile;
  });
