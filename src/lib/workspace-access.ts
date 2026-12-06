export type WorkspaceRole = "owner" | "editor" | "viewer";
export type WorkspaceMemberRole = Exclude<WorkspaceRole, "owner">;

export interface WorkspaceAccess {
  role: WorkspaceRole;
  canEdit: boolean;
  isOwner: boolean;
}

export function getWorkspaceAccess(role: string): WorkspaceAccess {
  const normalizedRole: WorkspaceRole = role === "editor" || role === "viewer" ? role : "owner";
  return {
    role: normalizedRole,
    canEdit: normalizedRole === "owner" || normalizedRole === "editor",
    isOwner: normalizedRole === "owner",
  };
}

export function workspaceRoleLabel(role: string): string {
  if (role === "owner") return "Proprietário";
  if (role === "editor") return "Editor";
  return "Somente leitura";
}
