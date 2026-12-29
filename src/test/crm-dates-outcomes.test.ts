import { describe, expect, it } from "vitest";
import {
  computeDashboardMetrics,
  computeFollowUpAlert,
  crmIsoDate,
  enrichLead,
  leadOutcome,
  todayIsoDate,
  type CrmLeadRow,
} from "@/lib/crm-constants";

describe("datas no fuso de Brasília", () => {
  it("mantém o dia local depois das 21h (quando o UTC já virou o dia)", () => {
    expect(todayIsoDate(new Date("2026-12-19T01:30:00Z"))).toBe("2026-12-18");
    expect(todayIsoDate(new Date("2026-12-19T03:30:00Z"))).toBe("2026-12-19");
  });

  it("converte horários para o dia local e preserva datas simples", () => {
    expect(crmIsoDate("2026-12-31T23:30:00-03:00")).toBe("2026-12-31");
    expect(crmIsoDate("2027-01-01T02:30:00+00:00")).toBe("2026-12-31");
    expect(crmIsoDate("2026-05-10")).toBe("2026-05-10");
  });
});

describe("etapas de ganho e perda do funil", () => {
  const pipelines = [{ id: "p1", won_stage: "Fechado", lost_stage: "Perdido" }];
  const base = { data_proxima_acao: "2020-01-01", ultimo_contato: "2020-01-01" };

  it("reconhece o ganho do próprio funil e o legado da planilha", () => {
    expect(leadOutcome({ etapa_funil: "Fechado", pipeline_id: "p1" }, pipelines)).toBe("won");
    expect(leadOutcome({ etapa_funil: "Venda concluída", pipeline_id: null }, pipelines)).toBe(
      "won",
    );
    expect(leadOutcome({ etapa_funil: "Perdido", pipeline_id: "p1" }, pipelines)).toBe("lost");
    expect(leadOutcome({ etapa_funil: "Qualificado", pipeline_id: "p1" }, pipelines)).toBeNull();
  });

  it("não cobra follow-up de lead fechado no funil", () => {
    expect(
      computeFollowUpAlert(
        { ...base, etapa_funil: "Fechado", pipeline_id: "p1" },
        "2026-12-18",
        pipelines,
      ),
    ).toBe("Em dia");
    expect(
      computeFollowUpAlert(
        { ...base, etapa_funil: "Qualificado", pipeline_id: "p1" },
        "2026-12-18",
        pipelines,
      ),
    ).toBe("RETOMAR CONTATO");
  });

  it("conta vendas e perdas pelas etapas do funil no painel", () => {
    const lead = (etapa_funil: string) =>
      enrichLead(
        {
          ...base,
          etapa_funil,
          pipeline_id: "p1",
          temperatura: "",
          visita_agendada: "Não",
          proposta_enviada: "Não",
          valor_proposta: null,
        } as unknown as CrmLeadRow,
        "2026-12-18",
        pipelines,
      );
    const metrics = computeDashboardMetrics(
      [lead("Fechado"), lead("Perdido"), lead("Qualificado")],
      ["Qualificado", "Fechado", "Perdido"],
      pipelines,
    );
    expect(metrics.vendas_concluidas).toBe(1);
    expect(metrics.leads_perdidos).toBe(1);
  });
});
