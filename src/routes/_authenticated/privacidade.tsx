import { createFileRoute } from "@tanstack/react-router";
import { PrivacyScreen } from "@/components/PrivacyScreen";
import { loadInsights } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/privacidade")({
  head: () => crmHead("Privacidade e LGPD", "Consentimentos, solicitações dos titulares, exportação, auditoria e revisão de retenção dos leads."),
  loader: ({ context }) => loadInsights(context.queryClient),
  component: PrivacyScreen,
});
