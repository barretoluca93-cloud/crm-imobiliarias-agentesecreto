import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/propostas")({
  head: () => crmHead("Propostas e Negociações", "Propostas relacionadas a imóveis, clientes e corretores com validade e histórico."),
  loader: ({ context }) => loadOperations(context.queryClient, "propostas"),
  component: () => <OperationsScreen resource="propostas" />,
});
