import { createFileRoute } from "@tanstack/react-router";
import { IntegrationsScreen } from "@/components/IntegrationsScreen";
import { accessQueryOptions, resolveSelectedWorkspace } from "@/lib/crm-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/integracoes")({
  head: () => crmHead("Integrações e Automações", "API, webhooks assinados e entregas de eventos para automações do Agente Secreto CRM."),
  loader: async ({ context }) => {
    const workspaceId = await resolveSelectedWorkspace(context.queryClient);
    if (workspaceId) await context.queryClient.ensureQueryData(accessQueryOptions(workspaceId));
  },
  component: IntegrationsScreen,
});
