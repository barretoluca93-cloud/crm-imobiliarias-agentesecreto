import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LIST_CATEGORIES, type ListCategoryKey } from "@/lib/crm-constants";
import { addListOptionFn, deleteListOptionFn } from "@/lib/crm.functions";
import { groupListOptions, loadSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/listas")({
  head: () => ({
    meta: [
      { title: "Listas por Empreendimento — CRM Digikasa" },
      { name: "description", content: "Gerencie todas as listas suspensas de qualificação e funil do CRM." },
      { property: "og:title", content: "Listas por Empreendimento — CRM Digikasa" },
      { property: "og:description", content: "Gerencie todas as listas suspensas de qualificação e funil do CRM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => loadSelectedWorkspace(context.queryClient),
  component: ListasPage,
});

function ListasPage() {
  const queryClient = useQueryClient();
  const { workspaceId } = useWorkspace();
  const { data } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const addOption = useServerFn(addListOptionFn);
  const deleteOption = useServerFn(deleteListOptionFn);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyCat, setBusyCat] = useState<string | null>(null);

  const grouped = groupListOptions(data.listOptions);
  const canEdit = data.access.canEdit;

  async function handleAdd(e: FormEvent, category: ListCategoryKey) {
    e.preventDefault();
    const label = (drafts[category] ?? "").trim();
    if (!label) return;
    setBusyCat(category);
    try {
      await addOption({ data: { workspaceId, category, label } });
      setDrafts((prev) => ({ ...prev, [category]: "" }));
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Opção adicionada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar opção.");
    } finally {
      setBusyCat(null);
    }
  }

  async function handleRemove(id: string) {
    try {
      await deleteOption({ data: { workspaceId, id } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Opção removida.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover opção.");
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="border-b border-border pb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">Configuração</p>
        <h1 className="font-serif text-3xl tracking-tight text-foreground">Listas do CRM</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Opções usadas nos seletores de leads e disponíveis em <code className="font-mono text-xs">/api/public/v1/listas</code>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {LIST_CATEGORIES.map(({ key, label }) => {
          const items = grouped[key] ?? [];
          return (
            <Card key={key}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-sm font-semibold">
                  <span>{label}</span>
                  <span className="font-mono text-[11px] font-normal text-muted-foreground">{key}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {items.map((item) => (
                    <Badge key={item.id} variant="secondary" className="gap-1 py-1 pr-1.5 pl-2.5 text-xs font-normal">
                      <span>{item.label}</span>
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => void handleRemove(item.id)}
                          aria-label={`Remover ${item.label}`}
                          className="rounded-sm p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      ) : null}
                    </Badge>
                  ))}
                </div>
                {canEdit ? (
                  <form onSubmit={(e) => void handleAdd(e, key)} className="flex gap-2">
                    <Input
                      value={drafts[key] ?? ""}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                      placeholder="Nova opção..."
                      className="h-8 text-xs"
                    />
                    <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5" disabled={busyCat === key}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}