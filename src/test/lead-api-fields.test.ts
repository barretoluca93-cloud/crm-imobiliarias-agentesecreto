import { describe, expect, it } from "vitest";
import { leadInputSchema, leadPatchSchema, toLeadInsert, toLeadUpdate } from "@/lib/crm-schemas";
import { AUTOMATIC_LEAD_FIELDS } from "@/lib/lead-api-fields";
import { buildOpenApiDocument } from "@/lib/openapi";

const ID = "8b0b6a2e-5d0f-4c55-9a53-0f6f0f0f0f0f";
const full = {
  property_id: ID, broker_id: ID, pipeline_id: ID, data_entrada: "2026-12-10", nome: "Mariana Costa", whatsapp: "11987654321",
  email: "mariana@example.com", origem_lead: "Site", campanha_anuncio: "Verão", interesse_principal: "Morar", tipo_unidade: "Studio",
  finalidade: "Investimento", faixa_renda: "Até R$ 5.000", forma_pagamento: "Financiamento", possui_fgts: "Sim", prazo_compra: "1 a 3 meses",
  etapa_funil: "Visita agendada", temperatura: "Quente", ultimo_contato: "2026-12-20", proxima_acao: "Confirmar visita",
  data_proxima_acao: "2026-12-28", responsavel: "Paula", objecoes_duvidas: "Preço", necessidades_criterios: "Varanda", historico: "Pediu a planta",
  visita_agendada: "Sim", data_visita: "2026-12-29", proposta_enviada: "Sim", valor_proposta: 350000, motivo_perda_pausa: "Pausa",
  custom_fields: { andar: 8 },
};

type Schema = { properties: Record<string, object> };
const doc = buildOpenApiDocument("https://crm.example/api/public/v1") as unknown as {
  paths: Record<string, Record<string, {
    requestBody: { content: { "application/json": { schema: Schema & { oneOf: Schema[] } } } };
    responses: { 200: { content: { "application/json": { schema: { properties: { data: Schema } } } } } };
  }>>;
};

describe("Lead data in the API", () => {
  it("covers every accepted field in this test", () => {
    expect(Object.keys(full).sort()).toEqual(Object.keys(leadInputSchema.shape).sort());
  });
  it("saves every field sent when creating and when changing a lead", () => {
    expect(toLeadInsert("owner", leadInputSchema.parse(full))).toMatchObject(full);
    expect(toLeadUpdate(leadPatchSchema.parse(full))).toEqual(full);
  });
  it("documents every field for creating, changing and reading", () => {
    const fields = Object.keys(full).sort();
    const leads = doc.paths["/leads"]!, lead = doc.paths["/leads/{id}"]!;
    expect(Object.keys(leads["post"]!.requestBody.content["application/json"].schema.oneOf[0]!.properties).sort()).toEqual(fields);
    expect(Object.keys(lead["patch"]!.requestBody.content["application/json"].schema.properties).sort()).toEqual([...fields, "append_historico"].sort());
    expect(Object.keys(lead["get"]!.responses[200].content["application/json"].schema.properties.data.properties).sort())
      .toEqual([...fields, ...Object.keys(AUTOMATIC_LEAD_FIELDS)].sort());
  });
  it("does not suggest creation defaults when changing a lead", () => {
    const patch = doc.paths["/leads/{id}"]!["patch"]!.requestBody.content["application/json"].schema;
    expect(JSON.stringify(patch)).not.toContain('"default"');
  });
});
