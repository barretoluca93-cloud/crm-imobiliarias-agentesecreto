import { describe, expect, it } from "vitest";
import { slugifyColumnKey } from "@/lib/crm-constants";
import { leadColumnCreateSchema, leadPatchSchema, toLeadUpdate } from "@/lib/crm-schemas";

describe("API changes preserve other CRM data", () => {
  it("changes only the supplied stage, leaving contact and qualification intact", () => {
    const patch = toLeadUpdate(leadPatchSchema.parse({ etapa_funil: "Em qualificação" }));
    const current = { nome: "Carlos", whatsapp: "11999990000", temperatura: "Quente", etapa_funil: "Novo lead" };
    expect({ ...current, ...patch }).toEqual({ nome: "Carlos", whatsapp: "11999990000", temperatura: "Quente", etapa_funil: "Em qualificação" });
  });
  it("appends a conversation without erasing previous history", () => {
    const patch = toLeadUpdate(leadPatchSchema.parse({ append_historico: "Visita confirmada" }), "Planta enviada");
    expect(patch.historico).toBe("Planta enviada\nVisita confirmada");
  });
  it("does not accept owner or automatic code changes", () => {
    const patch = toLeadUpdate(leadPatchSchema.parse({ owner_id: "other-account", code: "STJ-9999", nome: "Carlos" }));
    expect(patch).toEqual({ nome: "Carlos" });
  });
  it("generates clean column keys from Portuguese labels", () => {
    expect(slugifyColumnKey("Andar desejado")).toBe("andar_desejado");
    expect(slugifyColumnKey("Observação VIP (2026)")).toBe("observacao_vip_2026");
    expect(leadColumnCreateSchema.parse({ label: "Profissão", data_type: "text" })).toEqual({
      label: "Profissão",
      column_key: "profissao",
      data_type: "text",
      selection_options: [],
    });
  });
  it("merges custom column edits without erasing other custom columns", () => {
    const existing = { profissao: "Engenheiro", andar_desejado: 8 };
    const patch = toLeadUpdate(leadPatchSchema.parse({ custom_fields: { andar_desejado: 12 } }), undefined, existing);
    expect(patch.custom_fields).toEqual({ profissao: "Engenheiro", andar_desejado: 12 });

    const cleared = toLeadUpdate(leadPatchSchema.parse({ custom_fields: { profissao: "" } }), undefined, existing);
    expect(cleared.custom_fields).toEqual({ andar_desejado: 8 });
  });
});