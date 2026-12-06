import { describe, expect, it } from "vitest";
import { getWorkspaceAccess, WORKSPACE_MEMBER_ROLES } from "@/lib/workspace-access";

describe("Permissões do CRM compartilhado", () => {
  it("permite atribuir os perfis Proprietário, Editor e Somente leitura", () => {
    expect(WORKSPACE_MEMBER_ROLES).toEqual(["owner", "editor", "viewer"]);
  });

  it("permite que o proprietário edite e gerencie usuários", () => {
    expect(getWorkspaceAccess("owner")).toEqual({ role: "owner", canEdit: true, isOwner: true });
  });

  it("permite que o editor altere dados sem gerenciar usuários", () => {
    expect(getWorkspaceAccess("editor")).toEqual({ role: "editor", canEdit: true, isOwner: false });
  });

  it("bloqueia edição e gerenciamento para o perfil somente leitura", () => {
    expect(getWorkspaceAccess("viewer")).toEqual({ role: "viewer", canEdit: false, isOwner: false });
  });
});
