import { describe, expect, it } from "vitest";
import { resolveWorkspaceId } from "@/lib/workspace-selection";
import type { CrmWorkspace } from "@/lib/workspaces.functions";

const workspaces: CrmWorkspace[] = [
  { id: "10000000-0000-0000-0000-000000000001", owner_id: "owner", name: "SkyTower Jacaré", created_at: "2026-01-01" },
  { id: "10000000-0000-0000-0000-000000000002", owner_id: "owner", name: "Residencial Parque", created_at: "2026-01-02" },
];

describe("Seleção independente de empreendimentos", () => {
  it("mantém o empreendimento escolhido sem misturar a seleção", () => {
    expect(resolveWorkspaceId(workspaces, workspaces[1]!.id)).toBe(workspaces[1]!.id);
  });

  it("retorna ao SkyTower quando a seleção anterior não existe mais", () => {
    expect(resolveWorkspaceId(workspaces, "conta-inexistente")).toBe(workspaces[0]!.id);
  });
});
