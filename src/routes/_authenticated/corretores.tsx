import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/corretores")({
  head: () => crmHead("Corretores e Gestores", "Equipe imobiliária e distribuição automática de leads por empreendimento."),
  loader: ({ context }) => loadOperations(context.queryClient, "corretores"),
  component: () => <OperationsScreen resource="corretores" />,
});
