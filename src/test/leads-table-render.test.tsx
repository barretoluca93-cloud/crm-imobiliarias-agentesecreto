import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useServerFn: () => vi.fn(),
}));
vi.mock("@/lib/crm.functions", () => ({
  createLeadFn: "createLead", updateLeadFn: "updateLead", deleteLeadFn: "deleteLead",
  createLeadColumnFn: "createColumn", updateLeadColumnOptionsFn: "updateColumn", deleteLeadColumnFn: "deleteColumn",
}));
vi.mock("@/components/WorkspaceProvider", () => ({
  useWorkspace: () => ({ workspaceId: "w1", workspace: { name: "SkyTower" } }),
}));
vi.mock("@/components/LeadFormDialog", () => ({ LeadFormDialog: () => null }));
vi.mock("@/components/LeadColumnsDialog", () => ({ LeadColumnsDialog: () => null }));
vi.mock("@/components/AuditDialog", () => ({ AuditDialog: () => null }));

import { formatCrmDate } from "@/lib/crm-constants";
import { workspaceQueryOptions } from "@/lib/crm-queries";
import { Route } from "@/routes/_authenticated/leads";

const lead = {
  id: "1", seq_num: 1, code: "STJ-0001", nome: "Mariana Costa", data_entrada: "2026-12-10", ultimo_contato: "2026-12-20",
  whatsapp: "11987654321", email: "mariana@example.com", origem_lead: "Site", campanha_anuncio: "Verão", interesse_principal: "Morar",
  tipo_unidade: "Studio", finalidade: "Moradia própria", faixa_renda: "Até R$ 5.000", forma_pagamento: "Financiamento", possui_fgts: "Sim",
  prazo_compra: "1 a 3 meses", etapa_funil: "Visita agendada", temperatura: "Quente", proxima_acao: "Confirmar visita",
  data_proxima_acao: "2026-12-28", responsavel: "Equipe B", objecoes_duvidas: "Preço", necessidades_criterios: "Varanda",
  historico: "Pediu a planta", visita_agendada: "Sim", data_visita: "2026-12-29", proposta_enviada: "Não", valor_proposta: null,
  motivo_perda_pausa: "", broker_id: "b1", property_id: "p1", pipeline_id: "f1", first_contact_at: "2026-12-12T01:30:00Z", closed_at: null,
  custom_fields: { andar_desejado: "Oitavo" }, created_at: "2026-12-10T12:00:00Z", updated_at: "2026-12-20T12:00:00Z",
};

function renderLeads(leads: unknown[] = [lead], canEdit = true) {
  vi.spyOn(Route, "useSearch").mockReturnValue({} as never);
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(workspaceQueryOptions("w1").queryKey, {
    access: { role: "owner", canEdit, isOwner: true },
    leads, listOptions: [], contextItems: [], leadColumns: [{ id: "c1", column_key: "andar_desejado", label: "Andar desejado", data_type: "text", selection_options: [], sort_order: 0 }],
    relations: {
      brokers: [{ id: "b1", name: "Paula Reis" }],
      properties: [{ id: "p1", code: "IM-01", title: "Cobertura Centro" }],
      pipelines: [{ id: "f1", name: "Lançamentos", stages: ["Visita agendada"], won_stage: "Ganho", lost_stage: "Perdido" }],
    },
  } as never);
  const Page = Route.options.component as React.ComponentType;
  return render(<QueryClientProvider client={client}><Page /></QueryClientProvider>);
}

/** Value shown under each column title, so a misplaced cell is caught. */
function rowByHeader() {
  const headers = screen.getAllByRole("columnheader").map((h) => h.textContent ?? "");
  const cells = within(screen.getAllByRole("row")[1]!).getAllByRole("cell").map((c) => c.textContent ?? "");
  expect(cells).toHaveLength(headers.length);
  return Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
}

describe("Leads table", () => {
  it("shows the lead fields under their own titles as soon as the page opens", () => {
    renderLeads();
    expect(rowByHeader()).toMatchObject({
      "Data de entrada": "10/12/2026", "Último contato": "20/12/2026", Corretor: "Paula Reis",
      "E-mail": "mariana@example.com",
      Interesse: "Morar",
      Histórico: "Pediu a planta", Visita: "29/12/2026", Proposta: "Não",
    });
  });

  it("does not show the removed columns", () => {
    renderLeads();
    const row = rowByHeader();
    for (const title of ["Campanha", "Finalidade", "FGTS?", "Funil", "Data próx.", "Responsável", "Visita?", "Proposta?", "Primeiro contato", "Última atualização", "Imóvel de interesse", "Tipo de unidade", "Faixa de renda", "Forma de pagamento", "Prazo", "Venda concluída em", "Motivo da perda", "Necessidades", "Objeções e dúvidas"])
      expect(row).not.toHaveProperty([title]);
  });

  it("falls back to the typed name when the lead has no linked broker", () => {
    renderLeads([{ ...lead, broker_id: null }]);
    expect(rowByHeader()).toMatchObject({ Corretor: "Equipe B" });
  });

  it.each(["all", "essential"])("shows custom columns with their value (%s view)", (view) => {
    renderLeads();
    if (view === "essential") fireEvent.click(screen.getByRole("button", { name: /Visão essencial/ }));
    const index = screen.getAllByRole("columnheader").findIndex((h) => h.textContent === "Andar desejado");
    const cell = within(screen.getAllByRole("row")[1]!).getAllByRole("cell")[index]!;
    expect(within(cell).getByLabelText("Andar desejado")).toHaveProperty("value", "Oitavo");
  });

  it("keeps cells aligned in the essential view", () => {
    renderLeads();
    fireEvent.click(screen.getByRole("button", { name: /Visão essencial/ }));
    const row = rowByHeader();
    expect(row).toMatchObject({ "Data de entrada": "10/12/2026", "Último contato": "20/12/2026", Corretor: "Paula Reis" });
    expect(row).not.toHaveProperty("Histórico");
  });

  it.each([true, false])("spans the empty message over all columns (canEdit %s)", (canEdit) => {
    renderLeads([], canEdit);
    const span = () => screen.getByRole("cell").getAttribute("colspan");
    const count = () => String(screen.getAllByRole("columnheader").length);
    expect(span()).toBe(count());
    fireEvent.click(screen.getByRole("button", { name: /Visão essencial/ }));
    expect(span()).toBe(count());
  });

  it("formats dates and timestamps on the Brazilian calendar day", () => {
    expect(formatCrmDate("2026-12-05")).toBe("05/12/2026");
    expect(formatCrmDate("2026-12-12T01:30:00Z")).toBe("11/12/2026");
    expect(formatCrmDate(null)).toBe("—");
  });
});
