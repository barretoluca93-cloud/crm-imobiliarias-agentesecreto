import { describe, expect, it } from "vitest";
import type { EnrichedLead } from "@/lib/crm-constants";
import {
  boardStages,
  checkStageMove,
  groupLeadsByStage,
  LEGACY_PIPELINE_ID,
  OTHER_STAGES_LABEL,
  type BoardPipeline,
} from "@/lib/pipeline-board";

function lead(id: string, overrides: Partial<EnrichedLead> = {}): EnrichedLead {
  return {
    id,
    seq_num: Number(id),
    etapa_funil: "Novo lead",
    pipeline_id: null,
    motivo_perda_pausa: "",
    data_proxima_acao: null,
    alerta_followup: "Em dia",
    ...overrides,
  } as EnrichedLead;
}
const rental: BoardPipeline = {
  id: "p1",
  name: "Locação",
  stages: ["Contato", "Visita", "Fechado", "Desistiu"],
  won_stage: "Fechado",
  lost_stage: "Desistiu",
};

describe("quadro do funil", () => {
  it("usa as etapas do funil escolhido ou as da planilha, sem repetir nem vazias", () => {
    expect(boardStages(rental, ["X"])).toEqual(["Contato", "Visita", "Fechado", "Desistiu"]);
    expect(boardStages(undefined, ["Novo lead", " Novo lead ", "", "Perdido"])).toEqual([
      "Novo lead",
      "Perdido",
    ]);
    expect(boardStages({ ...rental, stages: null }, ["X"])).toEqual([]);
  });

  it("separa os leads por funil e manda etapas desconhecidas para Outras etapas", () => {
    const leads = [
      lead("1"),
      lead("2", { pipeline_id: "p1", etapa_funil: "Visita" }),
      lead("3", { etapa_funil: "Etapa antiga" }),
    ];
    const legacy = groupLeadsByStage(leads, LEGACY_PIPELINE_ID, ["Novo lead", "Perdido"]);
    expect(legacy.map((c) => [c.stage, c.leads.map((l) => l.id)])).toEqual([
      ["Novo lead", ["1"]],
      ["Perdido", []],
      [OTHER_STAGES_LABEL, ["3"]],
    ]);
    const custom = groupLeadsByStage(leads, "p1", boardStages(rental, []));
    expect(custom.find((c) => c.stage === "Visita")?.leads.map((l) => l.id)).toEqual(["2"]);
    expect(custom.some((c) => c.isExtra)).toBe(false);
  });

  it("coloca primeiro os leads atrasados e depois a próxima ação mais cedo", () => {
    const leads = [
      lead("1", { data_proxima_acao: "2026-12-20" }),
      lead("2", { alerta_followup: "AÇÃO ATRASADA" }),
      lead("3", { data_proxima_acao: "2026-12-19" }),
    ];
    expect(
      groupLeadsByStage(leads, LEGACY_PIPELINE_ID, ["Novo lead"])[0]?.leads.map((l) => l.id),
    ).toEqual(["2", "3", "1"]);
  });

  it("aplica as regras de ganho, perda e etapa inválida", () => {
    const stages = boardStages(rental, []);
    expect(
      checkStageMove(lead("1", { etapa_funil: "Contato" }), "Visita", rental, stages, false),
    ).toBe("ok");
    expect(
      checkStageMove(lead("1", { etapa_funil: "Contato" }), "Contato", rental, stages, true),
    ).toBe("same");
    expect(checkStageMove(lead("1"), "Fechado", rental, stages, false)).toBe("owner_only");
    expect(checkStageMove(lead("1"), "Fechado", rental, stages, true)).toBe("ok");
    expect(checkStageMove(lead("1"), "Desistiu", rental, stages, true)).toBe("needs_loss_reason");
    expect(
      checkStageMove(
        lead("1", { motivo_perda_pausa: "Comprou outro" }),
        "Desistiu",
        rental,
        stages,
        true,
      ),
    ).toBe("ok");
    expect(checkStageMove(lead("1"), OTHER_STAGES_LABEL, rental, stages, true)).toBe("invalid");
    expect(
      checkStageMove(
        lead("1"),
        "Venda concluída",
        undefined,
        ["Novo lead", "Venda concluída"],
        false,
      ),
    ).toBe("owner_only");
  });
});
