import { describe, expect, it } from "vitest";
import { DEFAULT_CONTEXT_ITEMS, HOW_TO_USE_ITEMS } from "@/lib/crm-constants";

// "Unidade garden" não existe em todos os empreendimentos, então não pode fazer
// parte do contexto nem do guia compartilhados.
describe("Contexto e guia não pressupõem unidades garden", () => {
  it("não traz o campo unidades_garden entre os campos de contexto", () => {
    expect(DEFAULT_CONTEXT_ITEMS.some((item) => item.field_key === "unidades_garden")).toBe(false);
    expect(DEFAULT_CONTEXT_ITEMS.some((item) => /garden/i.test(item.label) || /garden/i.test(item.value))).toBe(false);
  });

  it("não cita garden no guia de uso", () => {
    expect(HOW_TO_USE_ITEMS.some((item) => /garden/i.test(item.text) || /garden/i.test(item.title))).toBe(false);
  });
});
