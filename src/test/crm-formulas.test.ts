import { describe, expect, it } from "vitest";
import { computeDashboardMetrics, computeDaysWithoutContact, computeFollowUpAlert, enrichLead, type CrmLeadRow } from "@/lib/crm-constants";

function makeLead(overrides: Partial<CrmLeadRow>): CrmLeadRow {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    owner_id: "00000000-0000-0000-0000-000000000099",
    workspace_id: "00000000-0000-0000-0000-000000000098",
    seq_num: 1,
    code: "STJ-0001",
    data_entrada: "2026-12-01",
    nome: "Lead Teste",
    whatsapp: "(11) 99999-0000",
    email: "",
    origem_lead: "WhatsApp",
    campanha_anuncio: "",
    interesse_principal: "Morar",
    tipo_unidade: "Padrão - 64 m²",
    finalidade: "Moradia própria",
    faixa_renda: "R$ 8.001 a R$ 10.000",
    forma_pagamento: "Financiamento + FGTS",
    possui_fgts: "Sim",
    prazo_compra: "1 a 3 meses",
    etapa_funil: "Em qualificação",
    temperatura: "Quente",
    ultimo_contato: "2026-12-05",
    proxima_acao: "Enviar apresentação",
    data_proxima_acao: "2026-12-07",
    responsavel: "Ana",
    objecoes_duvidas: "",
    necessidades_criterios: "",
    historico: "",
    visita_agendada: "Não",
    data_visita: null,
    proposta_enviada: "Não",
    valor_proposta: null,
    motivo_perda_pausa: "",
    custom_fields: {},
    created_at: "2026-12-01T12:00:00Z",
    updated_at: "2026-12-05T12:00:00Z",
    ...overrides,
  };
}

describe("SkyTower Jacaré CRM spreadsheet formulas", () => {
  it("calculates days without contact from ultimo_contato", () => {
    expect(computeDaysWithoutContact("2026-12-02", "2026-12-06")).toBe(4);
    expect(computeDaysWithoutContact(null, "2026-12-06")).toBeNull();
  });

  it("marks AÇÃO ATRASADA when data_proxima_acao is before today for open leads", () => {
    expect(
      computeFollowUpAlert(
        { data_proxima_acao: "2026-12-04", ultimo_contato: "2026-12-05", etapa_funil: "Em qualificação" },
        "2026-12-06",
      ),
    ).toBe("AÇÃO ATRASADA");
  });

  it("marks RETOMAR CONTATO when 3 or more days passed since ultimo_contato", () => {
    expect(
      computeFollowUpAlert(
        { data_proxima_acao: "2026-12-10", ultimo_contato: "2026-12-03", etapa_funil: "Apresentação do empreendimento" },
        "2026-12-06",
      ),
    ).toBe("RETOMAR CONTATO");
  });

  it("keeps Venda concluída and Perdido always Em dia", () => {
    expect(
      computeFollowUpAlert(
        { data_proxima_acao: "2026-11-01", ultimo_contato: "2026-10-01", etapa_funil: "Venda concluída" },
        "2026-12-06",
      ),
    ).toBe("Em dia");
    expect(
      computeFollowUpAlert(
        { data_proxima_acao: "2026-11-01", ultimo_contato: "2026-10-01", etapa_funil: "Perdido" },
        "2026-12-06",
      ),
    ).toBe("Em dia");
  });

  it("aggregates Painel KPIs and funnel counts accurately", () => {
    const leads = [
      enrichLead(makeLead({ temperatura: "Quente", visita_agendada: "Sim", data_proxima_acao: "2026-12-04" }), "2026-12-06"),
      enrichLead(
        makeLead({
          id: "00000000-0000-0000-0000-000000000002",
          seq_num: 2,
          etapa_funil: "Venda concluída",
          temperatura: "Morno",
          proposta_enviada: "Sim",
          valor_proposta: 380000,
        }),
        "2026-12-06",
      ),
    ];
    const metrics = computeDashboardMetrics(leads);
    expect(metrics.total_leads).toBe(2);
    expect(metrics.leads_quentes).toBe(1);
    expect(metrics.visitas_agendadas).toBe(1);
    expect(metrics.propostas_enviadas).toBe(1);
    expect(metrics.vendas_concluidas).toBe(1);
    expect(metrics.followups_atrasados).toBe(1);
    expect(metrics.valor_total_propostas).toBe(380000);
  });
});