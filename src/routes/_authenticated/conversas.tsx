import { createFileRoute } from "@tanstack/react-router";
import { AgentConversationsPanel } from "@/components/AgentConversationsPanel";
import { PlanGate } from "@/components/PlanGate";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { loadSelectedWorkspace } from "@/lib/crm-queries";
import { canUseReports } from "@/lib/plans";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/conversas")({
  head: () =>
    crmHead(
      "Conversas do agente",
      "Relatório em planilha das conversas do agente com os leads, com filtros, exportação e API.",
    ),
  loader: ({ context }) => loadSelectedWorkspace(context.queryClient),
  component: ConversationsPage,
});

function ConversationsPage() {
  const { workspace } = useWorkspace();
  return (
    <PlanGate allowed={canUseReports} feature="Conversas do agente">
      <div className="mx-auto max-w-[1600px] space-y-5">
        <header className="border-b border-border pb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">
            {workspace.name}
          </p>
          <h1 className="mt-1 text-3xl font-semibold">Relatório de conversas do agente</h1>
        </header>
        <AgentConversationsPanel />
      </div>
    </PlanGate>
  );
}
