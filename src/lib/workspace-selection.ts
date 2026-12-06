import type { CrmWorkspace } from "@/lib/workspaces.functions";

const STORAGE_KEY = "crm-digikasa-selected-workspace";

export function readStoredWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(STORAGE_KEY);
}

export function storeWorkspaceId(workspaceId: string): void {
  if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, workspaceId);
}

export function resolveWorkspaceId(workspaces: readonly CrmWorkspace[], preferredId?: string | null): string {
  const storedId = preferredId === undefined ? readStoredWorkspaceId() : preferredId;
  const selected = workspaces.find((workspace) => workspace.id === storedId) ?? workspaces[0];
  if (!selected) throw new Error("Nenhum empreendimento disponível para esta conta.");
  return selected.id;
}
