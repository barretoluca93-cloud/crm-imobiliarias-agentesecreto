import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { classifyOperationApiError } from "@/lib/api-errors";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const scope = z.object({ workspaceId: z.string().uuid(), propertyId: z.string().uuid() });
export const getPropertyFilesFn = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator((input) => scope.parse(input)).handler(async ({ data, context }) => {
  const { readAllPages } = await import("@/lib/paginated-reads.server");
  const rows = await readAllPages((from, to) => context.supabase.from("crm_property_files").select("*").eq("workspace_id", data.workspaceId).eq("property_id", data.propertyId).order("created_at").order("id").range(from, to));
  if (!rows.length) return [];
  return rows;
});
export const registerPropertyFileFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input) => scope.extend({ name: z.string().min(1).max(200), path: z.string().max(500), mime: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "application/pdf"]), size: z.number().int().positive().max(50 * 1024 * 1024) }).parse(input)).handler(async ({ data, context }) => {
  if (!data.path.startsWith(`${data.workspaceId}/${data.propertyId}/`) || data.path.split("/").length !== 3) throw new Error("Caminho de arquivo inválido.");
  const { error } = await context.supabase.from("crm_property_files").insert({ workspace_id: data.workspaceId, property_id: data.propertyId, name: data.name, storage_path: data.path, mime_type: data.mime, size_bytes: data.size });
  if (error) throw new Error(classifyOperationApiError(error).message);
  return { saved: true };
});
export const removePropertyFileFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input) => scope.extend({ id: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
  const { data: row, error } = await context.supabase.from("crm_property_files").select("storage_path").eq("id", data.id).eq("workspace_id", data.workspaceId).eq("property_id", data.propertyId).single();
  if (error || !row) throw new Error("Arquivo não encontrado.");
  const { error: storageError } = await context.supabase.storage.from("crm-property-files").remove([row.storage_path]);
  if (storageError) throw new Error(storageError.message);
  const { error: deleteError } = await context.supabase.from("crm_property_files").delete().eq("id", data.id).eq("workspace_id", data.workspaceId);
  if (deleteError) throw new Error(deleteError.message);
  return { deleted: true };
});