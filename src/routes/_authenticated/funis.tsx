import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { OperationsScreen } from "@/components/OperationsScreen";
import { PipelineBoard } from "@/components/PipelineBoard";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadOperations } from "@/lib/operations-queries";
import { resolveSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/funis")({
  validateSearch: z.object({ aba: z.enum(["quadro", "configurar"]).optional() }),
  head: () =>
    crmHead(
      "Funis Comerciais",
      "Quadro Kanban dos leads por etapa e funis personalizáveis para venda, locação e captação.",
    ),
  loader: async ({ context }) => {
    const workspaceId = await resolveSelectedWorkspace(context.queryClient);
    await Promise.all([
      loadOperations(context.queryClient, "funis"),
      workspaceId
        ? context.queryClient.ensureQueryData(workspaceQueryOptions(workspaceId))
        : undefined,
    ]);
  },
  component: FunnelsPage,
});

function FunnelsPage() {
  const { aba = "quadro" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { workspace } = useWorkspace();
  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <header className="border-b border-border pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">
          {workspace.name}
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Funis Comerciais</h1>
      </header>
      <Tabs
        value={aba}
        onValueChange={(value) =>
          void navigate({ search: { aba: value as "quadro" | "configurar" }, replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="quadro">Quadro</TabsTrigger>
          <TabsTrigger value="configurar">Configurar funis</TabsTrigger>
        </TabsList>
        <TabsContent value="quadro" className="mt-4">
          <PipelineBoard />
        </TabsContent>
        <TabsContent value="configurar" className="mt-4">
          <OperationsScreen resource="funis" embedded />
        </TabsContent>
      </Tabs>
    </div>
  );
}
