import { describe, expect, it } from "vitest";
import { leadInputSchema, leadPatchSchema, toLeadInsert, toLeadUpdate } from "@/lib/crm-schemas";
import { leadJsonSchema, buildOpenApiDocument } from "@/lib/openapi";
import { completeLeadPayload } from "./fixtures/leads-api";

const id = "b0000000-0000-4000-8000-000000000001";
const payload = completeLeadPayload({ property_id: id, broker_id: id, pipeline_id: id });
const fields = Object.keys(leadInputSchema.shape);

describe("Cobertura de todos os campos editáveis dos Leads na API", () => {
  it("o exemplo inclui exatamente todos os campos editáveis", () => {
    expect(Object.keys(payload).sort()).toEqual(fields.sort());
  });
  it.each(fields)("POST e PUT/PATCH preservam o campo %s", (field) => {
    const expected = payload[field as keyof typeof payload];
    expect(toLeadInsert(id, leadInputSchema.parse(payload))).toHaveProperty(field, expected);
    expect(toLeadUpdate(leadPatchSchema.parse({ [field]: expected }))).toEqual({ [field]: expected });
  });
  it("preserva colunas manuais omitidas e permite limpar só a célula enviada", () => {
    const { resolucao: _removed, ...remaining } = payload.custom_fields;
    expect(toLeadUpdate(leadPatchSchema.parse({ custom_fields: { resumo_da_conversa: "Novo resumo", resolucao: null } }), undefined, payload.custom_fields).custom_fields)
      .toStrictEqual({ ...remaining, resumo_da_conversa: "Novo resumo" });
  });
  it("documenta todos os campos e os métodos efetivamente disponíveis", () => {
    expect(Object.keys(leadJsonSchema().properties).sort()).toEqual(fields.sort());
    const doc = buildOpenApiDocument("https://example.com/api/public/v1");
    expect(doc.paths["/leads/{id}"]).toHaveProperty("put.requestBody");
    expect(doc.paths["/leads/{id}"]).toHaveProperty("patch.requestBody");
    expect(doc.paths["/colunas"]).toHaveProperty("get.parameters");
  });
});
