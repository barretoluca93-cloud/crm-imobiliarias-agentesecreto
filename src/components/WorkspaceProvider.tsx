import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { resolveWorkspaceId, readStoredWorkspaceId, storeWorkspaceId } from "@/lib/workspace-selection";
import type { CrmWorkspace } from "@/lib/workspaces.functions";

interface WorkspaceContextValue {
  workspaceId: string;
  workspace: CrmWorkspace;
  workspaces: CrmWorkspace[];
  selectWorkspace: (workspaceId: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ workspaces, children }: { workspaces: CrmWorkspace[]; children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(() => readStoredWorkspaceId());
  const workspaceId = resolveWorkspaceId(workspaces, selectedId);
  const workspace = workspaces.find((item) => item.id === workspaceId);

  useEffect(() => {
    storeWorkspaceId(workspaceId);
  }, [workspaceId]);

  const value = useMemo<WorkspaceContextValue | null>(() => workspace ? ({
    workspaceId,
    workspace,
    workspaces,
    selectWorkspace: (nextId) => {
      storeWorkspaceId(nextId);
      setSelectedId(nextId);
      void queryClient.invalidateQueries({ queryKey: ["crm"] });
      void router.invalidate();
    },
  }) : null, [queryClient, router, workspace, workspaceId, workspaces]);

  if (!value) return null;
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Seletor de empreendimento não disponível.");
  return context;
}
