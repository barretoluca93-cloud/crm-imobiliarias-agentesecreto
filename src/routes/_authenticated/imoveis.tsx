import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/imoveis")({
  head: () => crmHead("Imóveis", "Cadastro de imóveis, disponibilidade, características e arquivos privados por empreendimento."),
  loader: ({ context }) => loadOperations(context.queryClient, "imoveis"),
  component: () => <OperationsScreen resource="imoveis" />,
});
