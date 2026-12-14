import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PlanId, PlanResource } from "@/lib/plans";

export type AccountPlanStatus = {
  plan: PlanId;
  usage: Record<PlanResource, number> | null;
  limits: Record<PlanResource, number | null>;
};

export const getAccountPlanFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("get_my_crm_plan", { _workspace_id: data.workspaceId });
    if (error || !result) throw new Error("Não foi possível carregar o plano.");
    return result as unknown as AccountPlanStatus;
  });
