import { createFileRoute } from "@tanstack/react-router";
import { ReportsScreen } from "@/components/ReportsScreen";
import { loadInsights } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => crmHead("Relatórios Comerciais", "Indicadores de origem, equipe, conversão, atendimento, visitas, propostas e metas por empreendimento."),
  loader: ({ context }) => loadInsights(context.queryClient),
  component: ReportsScreen,
});
