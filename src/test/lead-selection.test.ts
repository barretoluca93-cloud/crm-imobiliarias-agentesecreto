import { describe, expect, it } from "vitest";
import { leadColumnCreateSchema, selectionOptionsSchema, leadPatchSchema, toLeadUpdate } from "@/lib/crm-schemas";
describe("single-choice lead columns", () => {
  it("stores the user's custom options", () => {
    expect(leadColumnCreateSchema.parse({ label: "Preferência", data_type: "select", selection_options: [" Casa ", "Apartamento"] }).selection_options).toEqual(["Casa", "Apartamento"]);
  });
  it("requires options for selection columns", () => {
    expect(leadColumnCreateSchema.safeParse({ label: "Preferência", data_type: "select" }).success).toBe(false);
  });
  it("rejects duplicate choices", () => {
    expect(selectionOptionsSchema.safeParse(["Casa", "Casa"]).success).toBe(false);
  });
  it("preserves other cells when saving one choice", () => {
    const patch = leadPatchSchema.parse({ custom_fields: { preferencia: "Casa" } });
    expect(toLeadUpdate(patch, undefined, { profissao: "Médico" }).custom_fields).toEqual({ profissao: "Médico", preferencia: "Casa" });
  });
  it("does not accept several choices in one cell", () => {
    expect(leadPatchSchema.safeParse({ custom_fields: { preferencia: ["Casa", "Apartamento"] } }).success).toBe(false);
  });
});
