import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/funis")({
  head: () => crmHead("Funis Comerciais", "Funis personalizáveis e independentes para venda, locação e captação."),
  loader: ({ context }) => loadOperations(context.queryClient, "funis"),
  component: () => <OperationsScreen resource="funis" />,
});
