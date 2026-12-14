import { describe, expect, it } from "vitest";
import { resolveWorkspaceId } from "@/lib/workspace-selection";
import type { CrmWorkspace } from "@/lib/workspaces.functions";

const workspaces: CrmWorkspace[] = [
  { id: "10000000-0000-0000-0000-000000000001", owner_id: "owner", name: "SkyTower Jacaré", created_at: "2026-01-01", assignment_cursor: 0, distribution_enabled: false, retention_months: 2, company_name: null, brand_primary: null, brand_accent: null, brand_logo: null, brand_font: null, branding_completed: true },
  { id: "10000000-0000-0000-0000-000000000002", owner_id: "owner", name: "Residencial Parque", created_at: "2026-01-02", assignment_cursor: 0, distribution_enabled: false, retention_months: 2, company_name: null, brand_primary: null, brand_accent: null, brand_logo: null, brand_font: null, branding_completed: true },
];

describe("Seleção independente de empreendimentos", () => {
  it("mantém o empreendimento escolhido sem misturar a seleção", () => {
    expect(resolveWorkspaceId(workspaces, "10000000-0000-0000-0000-000000000002")).toBe("10000000-0000-0000-0000-000000000002");
  });

  it("retorna ao SkyTower quando a seleção anterior não existe mais", () => {
    expect(resolveWorkspaceId(workspaces, "conta-inexistente")).toBe("10000000-0000-0000-0000-000000000001");
  });
});
