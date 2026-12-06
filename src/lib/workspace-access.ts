export const WORKSPACE_MEMBER_ROLES = ["owner", "editor", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_MEMBER_ROLES)[number];
export type WorkspaceMemberRole = WorkspaceRole;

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
