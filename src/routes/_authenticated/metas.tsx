import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/metas")({
  head: () => crmHead("Metas Individuais e Coletivas", "Metas comerciais por corretor e para a equipe do empreendimento."),
  loader: ({ context }) => loadOperations(context.queryClient, "metas"),
  component: () => <OperationsScreen resource="metas" />,
});
