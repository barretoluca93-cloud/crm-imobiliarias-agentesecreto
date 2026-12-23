import type { SupabaseClient } from "@supabase/supabase-js";
import { todayIsoDate } from "@/lib/crm-constants";
import type { Database } from "@/integrations/supabase/types";
import {
  buildAssistantContext,
  buildSystemPrompt,
  trimHistory,
  type AssistantMessage,
  type AssistantSnapshot,
} from "@/lib/assistant";
import { getOptionLabels } from "@/lib/crm-queries";
import { getPlan } from "@/lib/plans";
import { readAllPages } from "@/lib/paginated-reads.server";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3.7-flash";

export class AssistantError extends Error {}

/** Confere acesso ao empreendimento e o plano Comando do dono, no servidor. */
export async function requireAssistantAccess(db: SupabaseClient<Database>, workspaceId: string) {
  const [{ data: role, error: roleError }, { data: ownerId, error: ownerError }] =
    await Promise.all([
      db.rpc("crm_workspace_role", { _workspace_id: workspaceId }),
      db.rpc("crm_workspace_owner_id", { _workspace_id: workspaceId }),
    ]);
  if (roleError || !role || ownerError || !ownerId)
    throw new AssistantError("Você não tem acesso a este empreendimento.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: plan, error: planError } = await supabaseAdmin.rpc("crm_account_plan", {
    _owner: ownerId,
  });
  if (planError) throw new AssistantError("Não foi possível conferir o plano.");
  if (getPlan(plan).aiAssistant === "none")
    throw new AssistantError("O Assistente de IA faz parte do plano Comando.");
  return role === "editor" || role === "viewer" ? role : "owner";
}

/** Lê só colunas não sensíveis: nenhum nome, contato ou texto livre de leads e corretores. */
export async function loadAssistantSnapshot(
  db: SupabaseClient<Database>,
  workspaceId: string,
  role: AssistantSnapshot["role"],
  today: string,
): Promise<AssistantSnapshot> {
  try {
    const [workspace, contextItems, pipelines, listOptions, leads, properties, activities] =
      await Promise.all([
        db.from("crm_workspaces").select("name").eq("id", workspaceId).single(),
        readAllPages((from, to) =>
          db
            .from("crm_context_items")
            .select("label,value")
            .eq("workspace_id", workspaceId)
            .order("sort_order")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          db
            .from("crm_pipelines")
            .select("name,purpose,stages,won_stage,lost_stage")
            .eq("workspace_id", workspaceId)
            .order("name")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          db
            .from("crm_list_options")
            .select("id,category,label,sort_order")
            .eq("workspace_id", workspaceId)
            .eq("category", "etapa_funil")
            .order("sort_order")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          db
            .from("crm_leads")
            .select(
              "etapa_funil,temperatura,origem_lead,interesse_principal,prazo_compra,forma_pagamento,data_proxima_acao,ultimo_contato",
            )
            .eq("workspace_id", workspaceId)
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          db
            .from("crm_properties")
            .select(
              "code,title,property_type,city,neighborhood,sale_price,rental_price,status,bedrooms,area",
            )
            .eq("workspace_id", workspaceId)
            .order("title")
            .order("id")
            .range(from, to),
        ),
        readAllPages((from, to) =>
          db
            .from("crm_activities")
            .select("activity_type,status,starts_at")
            .eq("workspace_id", workspaceId)
            .eq("status", "Pendente")
            .order("id")
            .range(from, to),
        ),
      ]);
    if (workspace.error) throw workspace.error;
    return {
      workspaceName: workspace.data.name,
      role,
      today,
      contextItems,
      pipelines,
      legacyStages: getOptionLabels(listOptions, "etapa_funil"),
      leads,
      properties,
      activities,
    } as AssistantSnapshot;
  } catch {
    throw new AssistantError("Não foi possível ler os dados do CRM para o assistente.");
  }
}

export async function callAssistantModel(
  system: string,
  messages: AssistantMessage[],
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new AssistantError("A IA ainda não está habilitada neste projeto.");
  const response = await fetcher(GATEWAY_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env["LOVABLE_AI_MODEL"] || DEFAULT_MODEL,
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  if (response.status === 429)
    throw new AssistantError("Muitas perguntas em pouco tempo. Aguarde um minuto e tente de novo.");
  if (response.status === 402)
    throw new AssistantError(
      "Os créditos de IA do projeto acabaram. Recarregue os créditos no Lovable.",
    );
  if (!response.ok) throw new AssistantError("O assistente não respondeu agora. Tente novamente.");
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const reply = body.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new AssistantError("O assistente não respondeu agora. Tente novamente.");
  return reply;
}

export async function answerAssistant(
  db: SupabaseClient<Database>,
  workspaceId: string,
  messages: AssistantMessage[],
  now = new Date(),
) {
  const role = await requireAssistantAccess(db, workspaceId);
  const snapshot = await loadAssistantSnapshot(
    db,
    workspaceId,
    role,
    todayIsoDate(now),
  );
  return callAssistantModel(
    buildSystemPrompt(buildAssistantContext(snapshot)),
    trimHistory(messages),
  );
}
