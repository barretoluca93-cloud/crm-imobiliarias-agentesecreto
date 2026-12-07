import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const getWebhookDeliveriesFn = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
  const { data: rows, error } = await context.supabase.from("crm_webhook_deliveries").select("id,payload,status,attempts,response_status,error_message,created_at,delivered_at").eq("workspace_id", data.workspaceId).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return rows ?? [];
});