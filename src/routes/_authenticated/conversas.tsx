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
        <header>
          <p className="crm-kicker">
            {workspace.name}
          </p>
          <h1 className="mt-1 text-3xl font-semibold">Conversas do agente</h1>
        </header>
        <AgentConversationsPanel showTitle={false} />
      </div>
    </PlanGate>
  );
}
