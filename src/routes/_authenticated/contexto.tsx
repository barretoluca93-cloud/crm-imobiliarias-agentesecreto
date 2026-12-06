import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { HOW_TO_USE_ITEMS } from "@/lib/crm-constants";
import { upsertContextItemFn } from "@/lib/crm.functions";
import { loadSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/contexto")({
  head: () => ({
    meta: [
      { title: "Contexto do Empreendimento & Guia — CRM Digikasa" },
      { name: "description", content: "Referência comercial independente de cada empreendimento e guia rápido de operação." },
      { property: "og:title", content: "Contexto do Empreendimento & Guia — CRM Digikasa" },
      { property: "og:description", content: "Referência comercial independente de cada empreendimento e guia rápido de operação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => loadSelectedWorkspace(context.queryClient),
  component: ContextoPage,
});

function ContextoPage() {
  const queryClient = useQueryClient();
  const { workspaceId, workspace } = useWorkspace();
  const { data } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const upsertItem = useServerFn(upsertContextItemFn);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const canEdit = data.access.canEdit;

  async function handleSave(item: { field_key: string; label: string; value: string; sort_order: number }) {
    const nextValue = edits[item.field_key] ?? item.value;
    setSavingKey(item.field_key);
    try {
      await upsertItem({
        data: {
          workspaceId,
          field_key: item.field_key,
          label: item.label,
          value: nextValue,
          sort_order: item.sort_order,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success(`${item.label} atualizado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-border pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">Referência Comercial</p>
        <h1 className="font-serif text-3xl tracking-tight text-foreground">Contexto {workspace.name} & Como Usar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Informações oficiais do empreendimento (editáveis também via <code className="font-mono text-xs">/api/public/v1/contexto</code>) e guia operacional.
        </p>
      </div>

      <Tabs defaultValue="contexto">
        <TabsList>
          <TabsTrigger value="contexto">Contexto {workspace.name}</TabsTrigger>
          <TabsTrigger value="guia">Como usar</TabsTrigger>
        </TabsList>

        <TabsContent value="contexto" className="mt-4 space-y-3">
          {data.contextItems.map((item) => {
            const currentVal = edits[item.field_key] ?? item.value;
            const dirty = edits[item.field_key] !== undefined && edits[item.field_key] !== item.value;
            return (
              <Card key={item.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                  <div className="w-full shrink-0 sm:w-52">
                    <p className="text-sm font-semibold text-foreground">{item.label}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{item.field_key}</p>
                  </div>
                  <Textarea
                    rows={2}
                    value={currentVal}
                    readOnly={!canEdit}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [item.field_key]: e.target.value }))}
                    className="flex-1 text-sm"
                  />
                  {canEdit ? (
                    <Button
                      size="sm"
                      variant={dirty ? "default" : "outline"}
                      disabled={savingKey === item.field_key || !dirty}
                      onClick={() => void handleSave(item)}
                      className="shrink-0"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      Salvar
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="guia" className="mt-4 grid gap-3 sm:grid-cols-2">
          {HOW_TO_USE_ITEMS.map((item) => (
            <Card key={item.title}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm leading-relaxed text-foreground/85">{item.text}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}