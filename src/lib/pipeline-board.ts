import type { EnrichedLead } from "@/lib/crm-constants";

export interface BoardPipeline {
  id: string;
  name: string;
  stages: unknown;
  lost_stage: string;
  won_stage: string;
}
export interface BoardColumn {
  stage: string;
  leads: EnrichedLead[];
  isExtra: boolean;
}

export const LEGACY_PIPELINE_ID = "__legacy";
export const LEGACY_WON_STAGE = "Venda concluída";
export const LEGACY_LOST_STAGE = "Perdido";
export const OTHER_STAGES_LABEL = "Outras etapas";

/** Etapas do funil escolhido; o funil da planilha usa as opções de "Etapa do funil". */
export function boardStages(
  pipeline: BoardPipeline | undefined,
  legacyStages: readonly string[],
): string[] {
  const raw = pipeline
    ? Array.isArray(pipeline.stages)
      ? pipeline.stages.map(String)
      : []
    : [...legacyStages];
  return [...new Set(raw.map((s) => s.trim()).filter(Boolean))];
}

export function closingStages(pipeline: BoardPipeline | undefined) {
  return {
    won: pipeline?.won_stage || LEGACY_WON_STAGE,
    lost: pipeline?.lost_stage || LEGACY_LOST_STAGE,
  };
}

/** Agrupa os leads do funil em colunas; etapas fora da lista vão para "Outras etapas". */
export function groupLeadsByStage(
  leads: readonly EnrichedLead[],
  pipelineId: string,
  stages: readonly string[],
): BoardColumn[] {
  const wanted = pipelineId === LEGACY_PIPELINE_ID ? null : pipelineId;
  const columns = new Map<string, EnrichedLead[]>(stages.map((stage) => [stage, []]));
  const extra: EnrichedLead[] = [];
  for (const lead of leads) {
    if ((lead.pipeline_id ?? null) !== wanted) continue;
    const bucket = columns.get(lead.etapa_funil);
    if (bucket) bucket.push(lead);
    else extra.push(lead);
  }
  const result: BoardColumn[] = stages.map((stage) => ({
    stage,
    leads: sortCards(columns.get(stage) ?? []),
    isExtra: false,
  }));
  if (extra.length > 0)
    result.push({ stage: OTHER_STAGES_LABEL, leads: sortCards(extra), isExtra: true });
  return result;
}

const ALERT_RANK: Record<string, number> = {
  "AÇÃO ATRASADA": 0,
  "RETOMAR CONTATO": 1,
  "Em dia": 2,
};
function sortCards(leads: EnrichedLead[]): EnrichedLead[] {
  return [...leads].sort(
    (a, b) =>
      (ALERT_RANK[a.alerta_followup] ?? 3) - (ALERT_RANK[b.alerta_followup] ?? 3) ||
      (a.data_proxima_acao ?? "9999").localeCompare(b.data_proxima_acao ?? "9999") ||
      b.seq_num - a.seq_num,
  );
}

export type StageMove = "ok" | "same" | "needs_loss_reason" | "owner_only" | "invalid";

/** Regras da mudança de etapa, iguais às da tela de Leads e às travas do banco. */
export function checkStageMove(
  lead: Pick<EnrichedLead, "etapa_funil" | "motivo_perda_pausa">,
  target: string,
  pipeline: BoardPipeline | undefined,
  stages: readonly string[],
  isOwner: boolean,
): StageMove {
  if (!stages.includes(target)) return "invalid";
  if (lead.etapa_funil === target) return "same";
  const { won, lost } = closingStages(pipeline);
  if (target === won && !isOwner) return "owner_only";
  if (target === lost && !lead.motivo_perda_pausa.trim()) return "needs_loss_reason";
  return "ok";
}
