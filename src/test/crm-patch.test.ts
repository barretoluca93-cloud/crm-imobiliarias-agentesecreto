import { describe, expect, it } from "vitest";
import { leadPatchSchema, toLeadUpdate } from "@/lib/crm-schemas";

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
});