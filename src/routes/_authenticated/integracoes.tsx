import { createFileRoute } from "@tanstack/react-router";
import { IntegrationsScreen } from "@/components/IntegrationsScreen";
import { loadInsights } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/integracoes")({
  head: () => crmHead("Integrações e Automações", "API, webhooks assinados e entregas de eventos para automações do CRM Digikasa."),
  loader: ({ context }) => loadInsights(context.queryClient),
  component: IntegrationsScreen,
});
