import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, GripVertical, MoveRight, Plus, Search, UserRound } from "lucide-react";
import { useMemo, useState, type DragEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { LeadFormDialog, type LeadFormValues } from "@/components/LeadFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { enrichLead, todayIsoDate, type CrmLeadRow, type EnrichedLead } from "@/lib/crm-constants";
import { createLeadFn, updateLeadFn } from "@/lib/crm.functions";
import { getOptionLabels, workspaceQueryOptions } from "@/lib/crm-queries";
import { alertBadgeClass, alertLabel, tempBadgeClass } from "@/lib/lead-badges";
import { buildLeadPayload } from "@/lib/lead-payload";
import {
  boardStages,
  checkStageMove,
  closingStages,
  groupLeadsByStage,
  LEGACY_PIPELINE_ID,
} from "@/lib/pipeline-board";

const DRAG_TYPE = "application/x-crm-lead";

export function PipelineBoard() {
  const { workspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const queryKey = workspaceQueryOptions(workspaceId).queryKey;
  const { data } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const updateLead = useServerFn(updateLeadFn);
  const createLead = useServerFn(createLeadFn);
  const { canEdit, isOwner } = data.access;
  const pipelines = data.relations.pipelines;

  const [pipelineId, setPipelineId] = useState<string>(LEGACY_PIPELINE_ID);
  const [search, setSearch] = useState("");
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [lossTarget, setLossTarget] = useState<{ lead: EnrichedLead; stage: string } | null>(null);
  const [lossReason, setLossReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLeadRow | null>(null);

  const pipeline = pipelines.find((p) => p.id === pipelineId);
  const stages = useMemo(
    () => boardStages(pipeline, getOptionLabels(data.listOptions, "etapa_funil")),
    [pipeline, data.listOptions],
  );
  const { won, lost } = closingStages(pipeline);
  const brokerNames = useMemo(
    () => new Map(data.relations.brokers.map((b) => [b.id, b.name])),
    [data.relations.brokers],
  );
  const enriched = useMemo(() => { const today = todayIsoDate(); return data.leads.map((l) => enrichLead(l, today, data.relations.pipelines)); }, [data.leads, data.relations.pipelines]);
  const countByPipeline = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lead of data.leads) {
      const key = lead.pipeline_id ?? LEGACY_PIPELINE_ID;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [data.leads]);
  const columns = useMemo(() => {
    const q = search.trim().toLowerCase();
    const visible = q
      ? enriched.filter((l) =>
          [l.nome, l.code ?? "", l.whatsapp, l.email, l.responsavel].some((v) =>
            v.toLowerCase().includes(q),
          ),
        )
      : enriched;
    return groupLeadsByStage(visible, pipelineId, stages);
  }, [enriched, search, pipelineId, stages]);

  async function saveStage(lead: EnrichedLead, stage: string, motivo?: string) {
    const previous = queryClient.getQueryData(queryKey);
    queryClient.setQueryData(queryKey, (current) =>
      current
        ? {
            ...current,
            leads: current.leads.map((l) =>
              l.id === lead.id
                ? {
                    ...l,
                    etapa_funil: stage,
                    ...(motivo !== undefined ? { motivo_perda_pausa: motivo } : {}),
                  }
                : l,
            ),
          }
        : current,
    );
    try {
      await updateLead({
        data: {
          workspaceId,
          id: lead.id,
          patch: {
            etapa_funil: stage,
            ...(motivo !== undefined ? { motivo_perda_pausa: motivo } : {}),
          },
        },
      });
      toast.success(`${lead.nome} movido para "${stage}".`);
    } catch (err) {
      if (previous) queryClient.setQueryData(queryKey, previous);
      toast.error(err instanceof Error ? err.message : "Não foi possível mover o lead.");
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
    }
  }

  function moveLead(lead: EnrichedLead, stage: string) {
    const result = checkStageMove(lead, stage, pipeline, stages, isOwner);
    if (result === "same" || result === "invalid") return;
    if (result === "owner_only") {
      toast.error(`Somente o Proprietário pode marcar "${stage}".`);
      return;
    }
    if (result === "needs_loss_reason") {
      setLossReason("");
      setLossTarget({ lead, stage });
      return;
    }
    void saveStage(lead, stage);
  }

  async function moveToPipeline(lead: EnrichedLead, id: string) {
    const target = pipelines.find((p) => p.id === id);
    const stage = boardStages(target, getOptionLabels(data.listOptions, "etapa_funil"))[0];
    if (!stage) {
      toast.error("Este funil não tem etapas.");
      return;
    }
    try {
      await updateLead({
        data: { workspaceId, id: lead.id, patch: { pipeline_id: target?.id ?? null, etapa_funil: stage } },
      });
      toast.success(`${lead.nome} movido para o funil "${target?.name ?? "Funil da planilha"}".`);
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível mover o lead.");
    }
  }

  async function confirmLoss(event: FormEvent) {
    event.preventDefault();
    if (!lossTarget || !lossReason.trim()) return;
    setBusy(true);
    await saveStage(lossTarget.lead, lossTarget.stage, lossReason.trim());
    setBusy(false);
    setLossTarget(null);
  }

  function onDrop(event: DragEvent, stage: string) {
    event.preventDefault();
    setDragOver(null);
    const id = event.dataTransfer.getData(DRAG_TYPE);
    const lead = enriched.find((l) => l.id === id);
    if (lead) moveLead(lead, stage);
  }

  async function handleSave(values: LeadFormValues) {
    setBusy(true);
    try {
      const payload = buildLeadPayload(values, data.leadColumns);
      if (editingLead)
        await updateLead({ data: { workspaceId, id: editingLead.id, patch: payload } });
      else await createLead({ data: { ...payload, workspaceId } });
      toast.success(editingLead ? "Lead atualizado." : "Lead cadastrado.");
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      setFormOpen(false);
      setEditingLead(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar lead.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={pipelineId} onValueChange={setPipelineId}>
          <SelectTrigger className="w-64" aria-label="Funil exibido">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={LEGACY_PIPELINE_ID}>
              Funil da planilha ({countByPipeline.get(LEGACY_PIPELINE_ID) ?? 0})
            </SelectItem>
            {pipelines.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} ({countByPipeline.get(p.id) ?? 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lead no quadro..."
            aria-label="Buscar lead no quadro"
            className="pl-8"
          />
        </div>
        {canEdit ? (
          <Button
            className="ml-auto"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo lead
          </Button>
        ) : null}
      </div>
      {canEdit ? (
        <p className="text-xs text-muted-foreground">
          Arraste os cartões entre as colunas ou use o botão{" "}
          <MoveRight aria-hidden="true" className="inline h-3 w-3" /> do cartão para mudar a etapa.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Você tem acesso somente de leitura a este quadro.
        </p>
      )}

      {stages.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Este funil não tem etapas. Cadastre as etapas na aba "Configurar funis".
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-3" role="list" aria-label="Etapas do funil">
          {columns.map((column) => {
            const tone =
              column.stage === won ? "bg-status-ok" : column.stage === lost ? "bg-status-danger" : "bg-primary";
            const droppable = canEdit && !column.isExtra;
            return (
              <section
                key={column.stage}
                role="listitem"
                aria-label={`${column.stage}, ${column.leads.length} leads`}
                className={`flex max-h-[calc(100vh-15rem)] min-h-64 w-72 shrink-0 flex-col rounded-lg bg-muted/70 ${dragOver === column.stage ? "ring-2 ring-ring" : ""}`}
                onDragOver={
                  droppable
                    ? (e) => {
                        if (e.dataTransfer.types.includes(DRAG_TYPE)) {
                          e.preventDefault();
                          setDragOver(column.stage);
                        }
                      }
                    : undefined
                }
                onDragLeave={
                  droppable ? () => setDragOver((s) => (s === column.stage ? null : s)) : undefined
                }
                onDrop={droppable ? (e) => onDrop(e, column.stage) : undefined}
              >
                <header className="flex items-center gap-2 px-3 pb-2 pt-3">
                  <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${column.isExtra ? "bg-muted-foreground/50" : tone}`} />
                  <h2 className="truncate text-sm font-semibold" title={column.stage}>
                    {column.stage}
                  </h2>
                  <span className="crm-num ml-auto shrink-0 text-sm text-muted-foreground">{column.leads.length}</span>
                </header>
                <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                  {column.leads.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                      {droppable ? "Solte um lead aqui" : "Nenhum lead"}
                    </p>
                  ) : null}
                  {column.leads.map((lead) => (
                    <article
                      key={lead.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_TYPE, lead.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => setDragOver(null)}
                      className={`group rounded-md border border-border bg-card p-3 text-sm transition-colors hover:border-primary/40 ${canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}
                    >
                      <div className="flex items-start gap-1.5">
                        {canEdit ? (
                          <GripVertical
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60"
                          />
                        ) : null}
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            setEditingLead(lead);
                            setFormOpen(true);
                          }}
                        >
                          <span className="crm-num block text-[11px] text-muted-foreground">
                            {lead.code}
                          </span>
                          <span className="block break-words font-semibold leading-snug hover:underline">
                            {lead.nome}
                          </span>
                        </button>
                        {canEdit ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0"
                                aria-label={`Mover ${lead.nome} para outra etapa`}
                                title="Mover para outra etapa"
                              >
                                <MoveRight className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                              <DropdownMenuLabel>Mover para</DropdownMenuLabel>
                              {stages.map((stage) => (
                                <DropdownMenuItem
                                  key={stage}
                                  disabled={stage === lead.etapa_funil}
                                  onSelect={() => moveLead(lead, stage)}
                                >
                                  {stage}
                                </DropdownMenuItem>
                              ))}
                              {pipelines.length > 0 ? <DropdownMenuLabel>Mover para outro funil</DropdownMenuLabel> : null}
                              {[{ id: LEGACY_PIPELINE_ID, name: "Funil da planilha" }, ...pipelines]
                                .filter((p) => p.id !== pipelineId)
                                .map((p) => (
                                  <DropdownMenuItem key={p.id} onSelect={() => void moveToPipeline(lead, p.id)}>
                                    {p.name}
                                  </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {lead.temperatura ? (
                          <Badge
                            variant="outline"
                            className={`border-transparent text-[11px] ${tempBadgeClass(lead.temperatura)}`}
                          >
                            {lead.temperatura}
                          </Badge>
                        ) : null}
                        {lead.alerta_followup !== "Em dia" ? (
                          <Badge
                            variant="outline"
                            className={`border-transparent text-[11px] ${alertBadgeClass(lead.alerta_followup)}`}
                          >
                            {alertLabel(lead.alerta_followup)}
                          </Badge>
                        ) : null}
                        {column.isExtra ? (
                          <Badge variant="outline" className="text-[11px]">
                            {lead.etapa_funil || "Sem etapa"}
                          </Badge>
                        ) : null}
                      </div>
                      {lead.proxima_acao ? (
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarClock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {lead.proxima_acao}
                          </span>
                        </p>
                      ) : null}
                      {(lead.broker_id && brokerNames.get(lead.broker_id)) || lead.responsavel ? (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <UserRound aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {(lead.broker_id && brokerNames.get(lead.broker_id)) ||
                              lead.responsavel}
                          </span>
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Dialog
        open={!!lossTarget}
        onOpenChange={(open) => {
          if (!open && !busy) setLossTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Motivo da perda</DialogTitle>
            <DialogDescription>
              Para mover {lossTarget?.lead.nome} para "{lossTarget?.stage}", informe o motivo.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void confirmLoss(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="board-loss-reason">Motivo</Label>
              <Textarea
                id="board-loss-reason"
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value)}
                rows={3}
                maxLength={1000}
                required
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setLossTarget(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={busy || !lossReason.trim()}>
                Mover lead
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <LeadFormDialog
        existingLeads={data.leads}
        relations={data.relations}
        open={formOpen}
        onOpenChange={setFormOpen}
        lead={editingLead}
        listOptions={data.listOptions}
        leadColumns={data.leadColumns}
        saving={busy}
        newLeadPipelineId={pipeline?.id}
        onSave={handleSave}
      />
    </div>
  );
}
