import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LeadFormDialog, type LeadFormValues } from "@/components/LeadFormDialog";
import { LEAD_FIELD_LABELS, type CrmLeadRow } from "@/lib/crm-constants";
import { buildLeadPayload } from "@/lib/lead-payload";

const REMOVED = ["campanha_anuncio", "finalidade", "possui_fgts", "data_proxima_acao", "property_id", "tipo_unidade", "faixa_renda", "forma_pagamento", "prazo_compra", "objecoes_duvidas", "necessidades_criterios"];
const pipelines = [{ id: "f1", name: "Locação", stages: ["Contato", "Assinado"], won_stage: "Assinado", lost_stage: "Perdido" }];
const lead = {
  id: "1", code: "L-1", nome: "Ana", whatsapp: "", email: "", data_entrada: "2026-12-10", origem_lead: "Site", campanha_anuncio: "Verão",
  finalidade: "Investimento", property_id: "p1", tipo_unidade: "Casa", faixa_renda: "Até R$ 5.000", forma_pagamento: "Financiamento", prazo_compra: "1 a 3 meses", possui_fgts: "Sim", data_proxima_acao: "2026-12-28", etapa_funil: "Contato", pipeline_id: "f1",
  responsavel: "Equipe B", visita_agendada: "Não", proposta_enviada: "Não", valor_proposta: null, motivo_perda_pausa: "", custom_fields: {},
} as unknown as CrmLeadRow;

async function save(editing: CrmLeadRow | null, newLeadPipelineId?: string) {
  const onSave = vi.fn<(values: LeadFormValues) => Promise<void>>().mockResolvedValue();
  render(
    <LeadFormDialog open onOpenChange={() => {}} lead={editing} existingLeads={[]} listOptions={[]} leadColumns={[]} saving={false}
      relations={{ brokers: [], pipelines }} newLeadPipelineId={newLeadPipelineId} onSave={onSave} />,
  );
  fireEvent.change(screen.getByLabelText("Nome do lead *"), { target: { value: "Bia" } });
  fireEvent.submit(screen.getByLabelText("Nome do lead *").closest("form")!);
  await vi.waitFor(() => expect(onSave).toHaveBeenCalled());
  return buildLeadPayload(onSave.mock.calls[0]![0], []);
}

describe("lead form", () => {
  it("leaves the removed fields and the funnel of an existing lead untouched", async () => {
    const payload = await save(lead);
    for (const key of REMOVED) expect(payload).not.toHaveProperty(key);
    expect(payload).toMatchObject({ nome: "Bia", pipeline_id: "f1", etapa_funil: "Contato", responsavel: "Equipe B" });
  });

  it("saves a lost lead without asking for a reason and keeps an existing one", async () => {
    expect(await save({ ...lead, etapa_funil: "Perdido" })).toMatchObject({ motivo_perda_pausa: "Não informado" });
    cleanup();
    expect(await save({ ...lead, etapa_funil: "Perdido", motivo_perda_pausa: "Comprou outro" })).toMatchObject({ motivo_perda_pausa: "Comprou outro" });
  });

  it("creates the lead in the funnel of the open board", async () => {
    expect(await save(null, "f1")).toMatchObject({ pipeline_id: "f1", etapa_funil: "Contato" });
  });

  it("shows exactly the editable columns of the table, under the same names", () => {
    render(
      <LeadFormDialog open onOpenChange={() => {}} lead={lead} existingLeads={[]} listOptions={[]} leadColumns={[]} saving={false}
        relations={{ brokers: [], pipelines }} onSave={async () => {}} />,
    );
    const names = new Set<string>();
    for (const tab of screen.getAllByRole("tab")) {
      fireEvent.mouseDown(tab, { button: 0 });
      document.querySelectorAll('[role="tabpanel"] label').forEach((l) => names.add(l.textContent!.replace(/ \*$| \(R\$\)$/, "")));
    }
    names.delete("Acrescentar interação ao histórico");
    expect([...names].sort()).toEqual([...Object.values(LEAD_FIELD_LABELS)].sort());
  });

  it("marks the visit and the proposal from the date and the value", async () => {
    const onSave = vi.fn<(values: LeadFormValues) => Promise<void>>().mockResolvedValue();
    render(
      <LeadFormDialog open onOpenChange={() => {}} lead={{ ...lead, proposta_enviada: "Sim" }} existingLeads={[]} listOptions={[]} leadColumns={[]} saving={false}
        relations={{ brokers: [], pipelines }} onSave={onSave} />,
    );
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Etapa & Ação" }), { button: 0 });
    fireEvent.change(screen.getByLabelText("Visita"), { target: { value: "2027-01-05" } });
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Histórico & Proposta" }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Desmarcar" }));
    fireEvent.submit(screen.getByLabelText("Proposta (R$)").closest("form")!);
    await vi.waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0]![0]).toMatchObject({ data_visita: "2027-01-05", visita_agendada: "Sim", proposta_enviada: "Não" });
  });

  it("creates the lead in the default funnel elsewhere", async () => {
    expect(await save(null)).toMatchObject({ pipeline_id: "", etapa_funil: "Novo lead" });
  });
});
