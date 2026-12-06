import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Columns3, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { LeadFormDialog, type LeadFormValues } from "@/components/LeadFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { enrichLead, type CrmLeadRow, type FollowUpAlert } from "@/lib/crm-constants";
import { createLeadFn, deleteLeadFn, updateLeadFn } from "@/lib/crm.functions";
import { getOptionLabels, workspaceQueryOptions } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/leads")({
  head: () => ({
    meta: [
      { title: "CRM - Leads — SkyTower Jacaré" },
      { name: "description", content: "Gestão completa dos leads do empreendimento SkyTower Jacaré." },
      { property: "og:title", content: "CRM - Leads — SkyTower Jacaré" },
      { property: "og:description", content: "Gestão completa dos leads do empreendimento SkyTower Jacaré." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQueryOptions),
  component: LeadsPage,
});

function alertBadgeClass(alert: FollowUpAlert): string {
  if (alert === "AÇÃO ATRASADA") return "crm-badge-danger";
  if (alert === "RETOMAR CONTATO") return "crm-badge-warn";
  return "crm-badge-ok";
}

function tempBadgeClass(temp: string): string {
  if (temp === "Quente") return "crm-badge-danger";
  if (temp === "Morno") return "crm-badge-warn";
  return "crm-badge-cold";
}

function LeadsPage() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(workspaceQueryOptions);
  const createLead = useServerFn(createLeadFn);
  const updateLead = useServerFn(updateLeadFn);
  const deleteLead = useServerFn(deleteLeadFn);

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [tempFilter, setTempFilter] = useState("ALL");
  const [alertFilter, setAlertFilter] = useState("ALL");
  const [showAllCols, setShowAllCols] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLeadRow | null>(null);
  const [saving, setSaving] = useState(false);

  const stages = getOptionLabels(data.listOptions, "etapa_funil");
  const temps = getOptionLabels(data.listOptions, "temperatura");

  const enriched = useMemo(() => data.leads.map((l) => enrichLead(l)), [data.leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((lead) => {
      if (stageFilter !== "ALL" && lead.etapa_funil !== stageFilter) return false;
      if (tempFilter !== "ALL" && lead.temperatura !== tempFilter) return false;
      if (alertFilter !== "ALL" && lead.alerta_followup !== alertFilter) return false;
      if (!q) return true;
      return (
        lead.nome.toLowerCase().includes(q) ||
        (lead.code ?? "").toLowerCase().includes(q) ||
        lead.whatsapp.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.responsavel.toLowerCase().includes(q)
      );
    });
  }, [enriched, search, stageFilter, tempFilter, alertFilter]);

  async function handleSave(values: LeadFormValues) {
    setSaving(true);
    try {
      const payload = {
        ...values,
        ultimo_contato: values.ultimo_contato || null,
        data_proxima_acao: values.data_proxima_acao || null,
        data_visita: values.data_visita || null,
        valor_proposta: values.valor_proposta ? Number(values.valor_proposta) : null,
      };
      if (editingLead) {
        await updateLead({ data: { id: editingLead.id, patch: payload } });
        toast.success("Lead atualizado.");
      } else {
        await createLead({ data: payload });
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
    try {
      await updateLead({ data: { id, patch: { etapa_funil: etapa } } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Etapa atualizada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar etapa.");
    }
  }

  async function handleDelete(lead: CrmLeadRow) {
    if (!window.confirm(`Excluir o lead ${lead.code ?? ""} (${lead.nome})?`)) return;
    try {
      await deleteLead({ data: { id: lead.id } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] });
      toast.success("Lead excluído.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir lead.");
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">CRM - Leads</p>
          <h1 className="font-serif text-3xl tracking-tight text-foreground">Base de Interessados</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtered.length} de {enriched.length} leads exibidos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowAllCols((v) => !v)}>
            <Columns3 className="mr-1.5 h-4 w-4" />
            {showAllCols ? "Visão essencial" : "Todas as 31 colunas"}
          </Button>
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

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/50 text-xs">
              <TableHead className="whitespace-nowrap">ID</TableHead>
              <TableHead className="whitespace-nowrap">Entrada</TableHead>
              <TableHead className="min-w-44">Nome do lead</TableHead>
              <TableHead className="whitespace-nowrap">WhatsApp</TableHead>
              {showAllCols ? <TableHead className="whitespace-nowrap">E-mail</TableHead> : null}
              <TableHead className="whitespace-nowrap">Origem</TableHead>
              {showAllCols ? <TableHead className="whitespace-nowrap">Campanha</TableHead> : null}
              <TableHead className="whitespace-nowrap">Interesse</TableHead>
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
              <TableHead className="min-w-48">Etapa do funil</TableHead>
              <TableHead className="whitespace-nowrap">Temp.</TableHead>
              <TableHead className="whitespace-nowrap">Último contato</TableHead>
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
              {showAllCols ? <TableHead className="whitespace-nowrap">Última atualização</TableHead> : null}
              <TableHead className="whitespace-nowrap">Dias s/ contato</TableHead>
              <TableHead className="whitespace-nowrap">Follow-up</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={showAllCols ? 30 : 14} className="py-12 text-center text-sm text-muted-foreground">
                  Nenhum lead encontrado. Clique em <strong>Novo Lead</strong> ou adicione via API REST.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((lead) => (
                <TableRow key={lead.id} className="text-xs">
                  <TableCell className="font-mono font-medium whitespace-nowrap">{lead.code}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{lead.data_entrada}</TableCell>
                  <TableCell className="font-medium">{lead.nome}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono">{lead.whatsapp || "—"}</TableCell>
                  {showAllCols ? <TableCell className="whitespace-nowrap">{lead.email || "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{lead.origem_lead || "—"}</TableCell>
                  {showAllCols ? <TableCell className="whitespace-nowrap">{lead.campanha_anuncio || "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{lead.interesse_principal || "—"}</TableCell>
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
                  <TableCell>
                    <Select value={lead.etapa_funil} onValueChange={(v) => void handleQuickStage(lead.id, v)}>
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {stages.map((s) => (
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
                  <TableCell className="whitespace-nowrap">{lead.ultimo_contato ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{lead.proxima_acao || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{lead.data_proxima_acao ?? "—"}</TableCell>
                  {showAllCols ? (
                    <>
                      <TableCell className="whitespace-nowrap">{lead.responsavel || "—"}</TableCell>
                      <TableCell className="max-w-52 truncate">{lead.objecoes_duvidas || "—"}</TableCell>
                      <TableCell className="max-w-52 truncate">{lead.necessidades_criterios || "—"}</TableCell>
                      <TableCell className="max-w-64 truncate">{lead.historico || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.visita_agendada}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.data_visita ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{lead.proposta_enviada}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono">
                        {lead.valor_proposta !== null ? `R$ ${lead.valor_proposta.toLocaleString("pt-BR")}` : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{lead.motivo_perda_pausa || "—"}</TableCell>
                    </>
                  ) : null}
                  {showAllCols ? <TableCell className="whitespace-nowrap">{new Date(lead.updated_at).toLocaleString("pt-BR")}</TableCell> : null}
                  <TableCell className="font-mono text-center">
                    {lead.dias_sem_contato !== null ? `${lead.dias_sem_contato}d` : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`border-0 text-[11px] whitespace-nowrap ${alertBadgeClass(lead.alerta_followup)}`}>
                      {lead.alerta_followup}
                    </Badge>
                  </TableCell>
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
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <LeadFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        lead={editingLead}
        listOptions={data.listOptions}
        saving={saving}
        onSave={handleSave}
      />
    </div>
  );
}