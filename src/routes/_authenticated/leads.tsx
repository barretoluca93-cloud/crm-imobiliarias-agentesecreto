import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Columns3, History, Mail, Pencil, Plus, Search, TableProperties, Trash2 } from "lucide-react";
import { z } from "zod";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LeadColumnsDialog } from "@/components/LeadColumnsDialog";
import { AuditDialog } from "@/components/AuditDialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { duplicateLeadIds } from "@/lib/crm-insights";
import { buildLeadPayload } from "@/lib/lead-payload";
import { alertBadgeClass, alertLabel, tempBadgeClass } from "@/lib/lead-badges";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { LeadFormDialog, type LeadFormValues } from "@/components/LeadFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { enrichLead, formatCrmDate, todayIsoDate, type CrmLeadColumn, type CrmLeadRow, type LeadColumnType } from "@/lib/crm-constants";
import { updateLeadColumnOptionsFn, createLeadColumnFn, createLeadFn, deleteLeadColumnFn, deleteLeadFn, updateLeadFn } from "@/lib/crm.functions";
import { getOptionLabels, loadSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/leads")({
  validateSearch: z.object({ aba: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Leads por Empreendimento — Agente Secreto CRM" },
      { name: "description", content: "Gestão completa e independente dos leads de cada empreendimento." },
      { property: "og:title", content: "Leads por Empreendimento — Agente Secreto CRM" },
      { property: "og:description", content: "Gestão completa e independente dos leads de cada empreendimento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => loadSelectedWorkspace(context.queryClient),
  component: LeadsPage,
});

/** Built-in columns of the table, without custom columns and edit actions. */
const LEAD_COLUMN_COUNT = 36;
const ESSENTIAL_COLUMN_COUNT = 15;

function InlineCustomCell({
  column,
  value,
  onCommit,
  readOnly,
}: {
  column: CrmLeadColumn;
  value: string | number | null | undefined;
  onCommit: (nextValue: string | number | null) => Promise<void>;
  readOnly: boolean;
}) {
  const initial = value !== null && value !== undefined ? String(value) : "";
  const [draft, setDraft] = useState(initial);
  const [prevProp, setPrevProp] = useState(initial);
  const [busy, setBusy] = useState(false);

  if (initial !== prevProp) {
    setPrevProp(initial);
    setDraft(initial);
  }

  async function commit() {
    if (readOnly) return;
    const trimmed = draft.trim();
    if (trimmed === initial) return;
    let parsed: string | number | null = trimmed === "" ? null : trimmed;
    if (column.data_type === "number" && trimmed !== "") {
      const num = Number(trimmed.replace(",", "."));
      if (!Number.isFinite(num)) {
        toast.error(`Valor numérico inválido em "${column.label}".`);
        setDraft(initial);
        return;
      }
      parsed = num;
    }
    setBusy(true);
    try {
      await onCommit(parsed);
    } finally {
      setBusy(false);
    }
  }

  if (column.data_type === "select") return (
    <select aria-label={column.label} value={initial} disabled={busy || readOnly}
      className="h-8 min-w-36 rounded-md border border-input bg-background px-2 text-xs focus-visible:outline-ring"
      onChange={async (e) => { setBusy(true); try { await onCommit(e.target.value || null); } finally { setBusy(false); } }}>
      <option value="">Selecione...</option>
      {(column.selection_options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );

  return (
    <Input
      aria-label={column.label}
      type={column.data_type === "number" ? "number" : column.data_type === "date" ? "date" : "text"}
      step={column.data_type === "number" ? "any" : undefined}
      value={draft}
      disabled={busy || readOnly}
      placeholder="—"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(initial);
          e.currentTarget.blur();
        }
      }}
      className="h-7 min-w-28 border-transparent bg-transparent px-1.5 text-xs shadow-none hover:border-border focus-visible:border-ring focus-visible:bg-background"
    />
  );
}

function LeadsPage() {
  const { aba } = Route.useSearch();
  const queryClient = useQueryClient();
  const { workspaceId, workspace } = useWorkspace();
  const { data } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const createLead = useServerFn(createLeadFn);
  const updateLead = useServerFn(updateLeadFn);
  const deleteLead = useServerFn(deleteLeadFn);
  const createLeadColumn = useServerFn(createLeadColumnFn);
  const updateColumnOptions = useServerFn(updateLeadColumnOptionsFn);
  const deleteLeadColumn = useServerFn(deleteLeadColumnFn);

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [tempFilter, setTempFilter] = useState("ALL");
  const [alertFilter, setAlertFilter] = useState("ALL");
  const [showAllCols, setShowAllCols] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(aba === "listas");
  const [editingLead, setEditingLead] = useState<CrmLeadRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [auditId, setAuditId] = useState<string | null>(null);
  const duplicateIds = useMemo(() => duplicateLeadIds(data.leads), [data.leads]);

  const stages = getOptionLabels(data.listOptions, "etapa_funil");
  const temps = getOptionLabels(data.listOptions, "temperatura");
  const leadColumns = data.leadColumns;
  const canEdit = data.access.canEdit;

  const enriched = useMemo(() => { const today = todayIsoDate(); return data.leads.map((l) => enrichLead(l, today, data.relations.pipelines)); }, [data.leads, data.relations.pipelines]);

  const relationNames = useMemo(() => ({
    brokers: new Map(data.relations.brokers.map((b) => [b.id, b.name])),
    properties: new Map(data.relations.properties.map((p) => [p.id, `${p.code} — ${p.title}`])),
    pipelines: new Map(data.relations.pipelines.map((p) => [p.id, p.name])),
  }), [data.relations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((lead) => {
      if (duplicatesOnly && !duplicateIds.has(lead.id)) return false;
      if (stageFilter !== "ALL" && lead.etapa_funil !== stageFilter) return false;
      if (tempFilter !== "ALL" && lead.temperatura !== tempFilter) return false;
      if (alertFilter !== "ALL" && lead.alerta_followup !== alertFilter) return false;
      if (!q) return true;
      const customMatch = Object.values(lead.custom_fields ?? {}).some(
        (val) => val !== null && val !== undefined && String(val).toLowerCase().includes(q),
      );
      return (
        lead.nome.toLowerCase().includes(q) ||
        (lead.code ?? "").toLowerCase().includes(q) ||
        lead.whatsapp.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.responsavel.toLowerCase().includes(q) ||
        customMatch
      );
    });
  }, [enriched, search, stageFilter, tempFilter, alertFilter, duplicatesOnly, duplicateIds]);

  async function handleSave(values: LeadFormValues) {
    setSaving(true);
    try {
      const payload = buildLeadPayload(values, leadColumns);
      if (editingLead) {
        await updateLead({ data: { workspaceId, id: editingLead.id, patch: payload } });
        toast.success("Lead atualizado.");
      } else {
        await createLead({ data: { ...payload, workspaceId } });
        toast.success("Lead cadastrado.");
      }
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      setDialogOpen(false);
      setEditingLead(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar lead.");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStage(id: string, etapa: string) {
    const lead = data.leads.find((item) => item.id === id);
    const pipeline = data.relations.pipelines.find((p) => p.id === lead?.pipeline_id);
    if (lead && etapa === (pipeline?.lost_stage ?? "Perdido") && !lead.motivo_perda_pausa.trim()) {
      setEditingLead({ ...lead, etapa_funil: etapa });
      setDialogOpen(true);
      toast.info("Informe o motivo da perda na aba Funil & Ação.");
      return;
    }
    try {
      await updateLead({ data: { workspaceId, id, patch: { etapa_funil: etapa } } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Etapa atualizada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar etapa.");
    }
  }

  async function handleQuickCustomCell(leadId: string, columnKey: string, nextValue: string | number | null) {
    try {
      await updateLead({ data: { workspaceId, id: leadId, patch: { custom_fields: { [columnKey]: nextValue } } } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Célula salva.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar valor.");
    }
  }

  async function handleCreateColumn(input: { label: string; data_type: LeadColumnType; selection_options?: string[] }) {
    try {
      await createLeadColumn({ data: { workspaceId, column: input } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success(`Coluna "${input.label}" adicionada.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar coluna.");
      throw err;
    }
  }

  async function handleUpdateColumnOptions(col: CrmLeadColumn, options: string[]) {
    try {
      await updateColumnOptions({ data: { workspaceId, id: col.id, selection_options: options } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Opções atualizadas.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Erro ao salvar opções."); throw err; }
  }

  async function handleDeleteColumn(col: CrmLeadColumn) {
    if (!window.confirm(`Remover a coluna "${col.label}" da tabela de leads?`)) return;
    try {
      await deleteLeadColumn({ data: { workspaceId, id: col.id } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success(`Coluna "${col.label}" removida.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao remover coluna.");
    }
  }

  async function handleDelete(lead: CrmLeadRow) {
    if (!window.confirm(`Excluir o lead ${lead.code ?? ""} (${lead.nome})?`)) return;
    try {
      await deleteLead({ data: { workspaceId, id: lead.id } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Lead excluído.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir lead.");
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="crm-kicker">{workspace.name}</p>
          <h1 className="text-3xl font-semibold text-foreground">Leads</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered.length} de {enriched.length} leads exibidos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <Button variant="outline" size="sm" onClick={() => setColumnsOpen(true)}>
              <TableProperties className="mr-1.5 h-4 w-4" />
              Adicionar coluna
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => setShowAllCols((v) => !v)}>
            <Columns3 className="mr-1.5 h-4 w-4" />
            {showAllCols ? "Visão essencial" : `Todas as ${LEAD_COLUMN_COUNT + leadColumns.length} colunas`}
          </Button>
          {canEdit ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingLead(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Novo Lead
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, ID, WhatsApp..."
            className="pl-9"
          />
        </div>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Etapa do funil" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as etapas</SelectItem>
            {stages.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tempFilter} onValueChange={setTempFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Temperatura" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as temperaturas</SelectItem>
            {temps.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={alertFilter} onValueChange={setAlertFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Alerta de follow-up" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os alertas</SelectItem>
            <SelectItem value="AÇÃO ATRASADA">AÇÃO ATRASADA</SelectItem>
            <SelectItem value="RETOMAR CONTATO">RETOMAR CONTATO</SelectItem>
            <SelectItem value="Em dia">Em dia</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-2"><Checkbox id="duplicates-only" checked={duplicatesOnly} onCheckedChange={(v) => setDuplicatesOnly(v === true)} /><Label htmlFor="duplicates-only">Possíveis duplicados ({duplicateIds.size})</Label></div>
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50 text-xs">
              <TableHead className="whitespace-nowrap">ID</TableHead>
              <TableHead className="min-w-44 bg-[color-mix(in_srgb,var(--muted)_60%,color-mix(in_srgb,var(--secondary)_50%,var(--card)))] md:sticky md:left-0 md:z-10">Nome do lead</TableHead>
              <TableHead className="whitespace-nowrap">Data de entrada</TableHead>
              <TableHead className="whitespace-nowrap">Último contato</TableHead>
              <TableHead className="whitespace-nowrap">WhatsApp</TableHead>
              {showAllCols ? <TableHead className="whitespace-nowrap">E-mail</TableHead> : null}
              <TableHead className="whitespace-nowrap">Origem</TableHead>
              {showAllCols ? <TableHead className="whitespace-nowrap">Campanha</TableHead> : null}
              <TableHead className="whitespace-nowrap">Interesse</TableHead>
              <TableHead className="whitespace-nowrap">Corretor</TableHead>
              {showAllCols ? <TableHead className="whitespace-nowrap">Imóvel de interesse</TableHead> : null}
              <TableHead className="whitespace-nowrap">Unidade</TableHead>
              {showAllCols ? (
                <>
                  <TableHead className="whitespace-nowrap">Finalidade</TableHead>
                  <TableHead className="whitespace-nowrap">Faixa de renda</TableHead>
                  <TableHead className="whitespace-nowrap">Pagamento</TableHead>
                  <TableHead className="whitespace-nowrap">FGTS?</TableHead>
                  <TableHead className="whitespace-nowrap">Prazo</TableHead>
                </>
              ) : null}
              {showAllCols ? <TableHead className="whitespace-nowrap">Funil</TableHead> : null}
              <TableHead className="min-w-48">Etapa do funil</TableHead>
              <TableHead className="whitespace-nowrap">Temp.</TableHead>
              <TableHead className="whitespace-nowrap">Próxima ação</TableHead>
              <TableHead className="whitespace-nowrap">Data próx.</TableHead>
              {showAllCols ? (
                <>
                  <TableHead className="whitespace-nowrap">Responsável</TableHead>
                  <TableHead className="min-w-44">Objeções</TableHead>
                  <TableHead className="min-w-44">Necessidades</TableHead>
                  <TableHead className="min-w-56">Histórico</TableHead>
                  <TableHead className="whitespace-nowrap">Visita?</TableHead>
                  <TableHead className="whitespace-nowrap">Data visita</TableHead>
                  <TableHead className="whitespace-nowrap">Proposta?</TableHead>
                  <TableHead className="whitespace-nowrap">Valor (R$)</TableHead>
                  <TableHead className="whitespace-nowrap">Motivo perda</TableHead>
                </>
              ) : null}
              {showAllCols ? (
                <>
                  <TableHead className="whitespace-nowrap">Primeiro contato</TableHead>
                  <TableHead className="whitespace-nowrap">Venda concluída em</TableHead>
                  <TableHead className="whitespace-nowrap">Última atualização</TableHead>
                </>
              ) : null}
              <TableHead className="whitespace-nowrap">Dias s/ contato</TableHead>
              <TableHead className="whitespace-nowrap">Follow-up</TableHead>
              {leadColumns.map((col) => (
                <TableHead key={col.id} className="whitespace-nowrap">
                  {col.label}
                </TableHead>
              ))}
              {canEdit ? (
                <TableHead className="w-10 px-1 text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Adicionar nova coluna"
                    title="Adicionar nova coluna"
                    onClick={() => setColumnsOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </TableHead>
              ) : null}
              {canEdit ? <TableHead className="text-right">Ações</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={(showAllCols ? LEAD_COLUMN_COUNT : ESSENTIAL_COLUMN_COUNT) + leadColumns.length + (canEdit ? 2 : 0)} className="py-12 text-center text-sm text-muted-foreground">
                  {canEdit ? "Nenhum lead encontrado. Clique em Novo Lead ou adicione via API REST." : "Nenhum lead encontrado neste CRM."}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((lead) => (
                <TableRow key={lead.id} className="text-xs">
                  <TableCell className="crm-num font-medium whitespace-nowrap text-muted-foreground">{lead.code}</TableCell>
                  <TableCell className="whitespace-nowrap bg-card py-1.5 text-sm font-medium md:sticky md:left-0 md:z-10"><div className="flex items-center gap-0.5"><span className="mr-1">{lead.nome}</span>{duplicateIds.has(lead.id) ? <Badge variant="outline" className="ml-2 text-status-warn">Duplicado</Badge> : null}{lead.email ? <Button asChild variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground"><a href={`mailto:${lead.email}`} aria-label={`Enviar e-mail para ${lead.nome}`} title="Enviar e-mail"><Mail className="h-3 w-3" /></a></Button> : null}{data.access.isOwner ? <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" aria-label={`Histórico de ${lead.nome}`} title="Histórico de alterações" onClick={() => setAuditId(lead.id)}><History className="h-3 w-3" /></Button> : null}</div></TableCell>
                  <TableCell className="whitespace-nowrap crm-num">{formatCrmDate(lead.data_entrada)}</TableCell>
                  <TableCell className="whitespace-nowrap crm-num">{formatCrmDate(lead.ultimo_contato)}</TableCell>
                  <TableCell className="whitespace-nowrap crm-num">{lead.whatsapp || "—"}</TableCell>
                  {showAllCols ? <TableCell className="whitespace-nowrap">{lead.email || "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{lead.origem_lead || "—"}</TableCell>
                  {showAllCols ? <TableCell className="whitespace-nowrap">{lead.campanha_anuncio || "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{lead.interesse_principal || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{(lead.broker_id && relationNames.brokers.get(lead.broker_id)) || "—"}</TableCell>
                  {showAllCols ? <TableCell className="whitespace-nowrap">{(lead.property_id && relationNames.properties.get(lead.property_id)) || "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{lead.tipo_unidade || "—"}</TableCell>
                  {showAllCols ? (
                    <>
                      <TableCell className="whitespace-nowrap">{lead.finalidade || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.faixa_renda || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.forma_pagamento || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.possui_fgts || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.prazo_compra || "—"}</TableCell>
                    </>
                  ) : null}
                  {showAllCols ? <TableCell className="whitespace-nowrap">{(lead.pipeline_id && relationNames.pipelines.get(lead.pipeline_id)) || "Funil atual da planilha"}</TableCell> : null}
                  <TableCell>
                    <Select value={lead.etapa_funil} disabled={!canEdit} onValueChange={(v) => void handleQuickStage(lead.id, v)}>
                      <SelectTrigger className="h-7 min-w-44 border-transparent bg-transparent px-2 text-xs shadow-none hover:border-border focus-visible:border-ring">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(data.relations.pipelines.find((p) => p.id === lead.pipeline_id)?.stages instanceof Array ? (data.relations.pipelines.find((p) => p.id === lead.pipeline_id)?.stages as string[]) : stages).map((s) => (
                          <SelectItem key={s} value={s} className="text-xs">
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`border-0 text-[11px] ${tempBadgeClass(lead.temperatura)}`}>
                      {lead.temperatura || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{lead.proxima_acao || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatCrmDate(lead.data_proxima_acao)}</TableCell>
                  {showAllCols ? (
                    <>
                      <TableCell className="whitespace-nowrap">{lead.responsavel || "—"}</TableCell>
                      <TableCell className="max-w-52 truncate">{lead.objecoes_duvidas || "—"}</TableCell>
                      <TableCell className="max-w-52 truncate">{lead.necessidades_criterios || "—"}</TableCell>
                      <TableCell className="max-w-64 truncate">{lead.historico || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.visita_agendada}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatCrmDate(lead.data_visita)}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.proposta_enviada}</TableCell>
                      <TableCell className="whitespace-nowrap crm-num">
                        {lead.valor_proposta !== null ? `R$ ${lead.valor_proposta.toLocaleString("pt-BR")}` : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{lead.motivo_perda_pausa || "—"}</TableCell>
                    </>
                  ) : null}
                  {showAllCols ? (
                    <>
                      <TableCell className="whitespace-nowrap">{formatCrmDate(lead.first_contact_at)}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatCrmDate(lead.closed_at)}</TableCell>
                      <TableCell className="whitespace-nowrap">{new Date(lead.updated_at).toLocaleString("pt-BR")}</TableCell>
                    </>
                  ) : null}
                  <TableCell className="crm-num text-center">
                    {lead.dias_sem_contato !== null ? `${lead.dias_sem_contato}d` : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`border-0 text-[11px] whitespace-nowrap ${alertBadgeClass(lead.alerta_followup)}`}>
                      {alertLabel(lead.alerta_followup)}
                    </Badge>
                  </TableCell>
                  {leadColumns.map((col) => (
                    <TableCell key={col.id} className="p-1">
                      <InlineCustomCell
                        column={col}
                        value={lead.custom_fields?.[col.column_key]}
                        onCommit={(val) => handleQuickCustomCell(lead.id, col.column_key, val)}
                        readOnly={!canEdit}
                      />
                    </TableCell>
                  ))}
                  {canEdit ? <TableCell className="w-10 px-1" /> : null}
                  {canEdit ? (
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar ${lead.nome}`}
                        onClick={() => {
                          setEditingLead(lead);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Excluir ${lead.nome}`}
                        onClick={() => void handleDelete(lead)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {canEdit ? (
        <>
          <LeadFormDialog
        existingLeads={data.leads}
        relations={data.relations}
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            lead={editingLead}
            listOptions={data.listOptions}
            leadColumns={leadColumns}
            saving={saving}
            onSave={handleSave}
          />
      <AuditDialog workspaceId={workspaceId} recordId={auditId} onClose={() => setAuditId(null)} />

          <LeadColumnsDialog
            open={columnsOpen}
            onOpenChange={setColumnsOpen}
            columns={leadColumns}
            onCreate={handleCreateColumn}
        onUpdateOptions={handleUpdateColumnOptions}
            onDelete={handleDeleteColumn}
          />
        </>
      ) : null}
    </div>
  );
}