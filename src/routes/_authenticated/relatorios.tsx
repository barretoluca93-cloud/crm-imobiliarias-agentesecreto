import { createFileRoute } from "@tanstack/react-router";
import { ReportsScreen } from "@/components/ReportsScreen";
import { PlanGate } from "@/components/PlanGate";
import { canUseReports } from "@/lib/plans";
import { loadInsights } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => crmHead("Relatórios Comerciais", "Indicadores de origem, equipe, conversão, atendimento, visitas e fechamentos por empreendimento."),
  loader: ({ context }) => loadInsights(context.queryClient),
  component: ReportsPage,
});

function ReportsPage() {
  return <PlanGate allowed={canUseReports} feature="Relatórios"><ReportsScreen /></PlanGate>;
}
