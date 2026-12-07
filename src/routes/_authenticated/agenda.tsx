import { createFileRoute } from "@tanstack/react-router";
import { OperationsScreen } from "@/components/OperationsScreen";
import { loadOperations } from "@/lib/operations-queries";
import { crmHead } from "@/lib/route-head";
export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => crmHead("Agenda e Atividades", "Visitas, reuniões, ligações, mensagens, tarefas e follow-ups do empreendimento."),
  loader: ({ context }) => loadOperations(context.queryClient, "atividades"),
  component: () => <OperationsScreen resource="atividades" />,
});
