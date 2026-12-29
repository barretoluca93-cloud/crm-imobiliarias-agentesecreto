import { useEffect, useState, type FormEvent } from "react";
import { Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { LEAD_FIELD_LABELS, todayIsoDate, type CrmLeadColumn, type CrmLeadRow, type ListCategoryKey } from "@/lib/crm-constants";
import { getOptionLabels, type ListOptionRow } from "@/lib/crm-queries";
import { normalizePhone } from "@/lib/crm-insights";

export interface LeadFormValues {
  property_id: string;
  broker_id: string;
  pipeline_id: string;
  data_entrada: string;
  nome: string;
  whatsapp: string;
  email: string;
  origem_lead: string;
  interesse_principal: string;
  tipo_unidade: string;
  faixa_renda: string;
  forma_pagamento: string;
  prazo_compra: string;
  etapa_funil: string;
  temperatura: string;
  ultimo_contato: string;
  proxima_acao: string;
  responsavel: string;
  objecoes_duvidas: string;
  necessidades_criterios: string;
  historico: string;
  visita_agendada: string;
  data_visita: string;
  proposta_enviada: string;
  valor_proposta: string;
  motivo_perda_pausa: string;
  custom_fields: Record<string, string>;
}

function emptyForm(pipelineId = "", firstStage = "Novo lead"): LeadFormValues {
  return {
    property_id: "", broker_id: "", pipeline_id: pipelineId,
    data_entrada: todayIsoDate(),
    nome: "",
    whatsapp: "",
    email: "",
    origem_lead: "WhatsApp",
    interesse_principal: "Morar",
    tipo_unidade: "",
    faixa_renda: "",
    forma_pagamento: "",
    prazo_compra: "",
    etapa_funil: firstStage,
    temperatura: "Morno",
    ultimo_contato: todayIsoDate(),
    proxima_acao: "Enviar apresentação",
    responsavel: "",
    objecoes_duvidas: "",
    necessidades_criterios: "",
    historico: "",
    visita_agendada: "Não",
    data_visita: "",
    proposta_enviada: "Não",
    valor_proposta: "",
    motivo_perda_pausa: "",
    custom_fields: {},
  };
}

function leadToForm(lead: CrmLeadRow): LeadFormValues {
  const customStrings: Record<string, string> = {};
  if (lead.custom_fields && typeof lead.custom_fields === "object") {
    for (const [k, v] of Object.entries(lead.custom_fields)) {
      if (v !== null && v !== undefined) customStrings[k] = String(v);
    }
  }
  return {
    property_id: lead.property_id ?? "", broker_id: lead.broker_id ?? "", pipeline_id: lead.pipeline_id ?? "",
    data_entrada: lead.data_entrada ?? todayIsoDate(),
    nome: lead.nome,
    whatsapp: lead.whatsapp,
    email: lead.email,
    origem_lead: lead.origem_lead,
    interesse_principal: lead.interesse_principal,
    tipo_unidade: lead.tipo_unidade,
    faixa_renda: lead.faixa_renda,
    forma_pagamento: lead.forma_pagamento,
    prazo_compra: lead.prazo_compra,
    etapa_funil: lead.etapa_funil,
    temperatura: lead.temperatura,
    ultimo_contato: lead.ultimo_contato ?? "",
    proxima_acao: lead.proxima_acao,
    responsavel: lead.responsavel,
    objecoes_duvidas: lead.objecoes_duvidas,
    necessidades_criterios: lead.necessidades_criterios,
    historico: lead.historico,
    visita_agendada: lead.visita_agendada,
    data_visita: lead.data_visita ?? "",
    proposta_enviada: lead.proposta_enviada,
    valor_proposta: lead.valor_proposta !== null ? String(lead.valor_proposta) : "",
    motivo_perda_pausa: lead.motivo_perda_pausa,
    custom_fields: customStrings,
  };
}

interface LeadFormDialogProps {
  existingLeads: readonly CrmLeadRow[];
  relations: { properties: { id: string; code: string; title: string }[]; brokers: { id: string; name: string }[]; pipelines: { id: string; name: string; stages: unknown; lost_stage: string; won_stage: string }[] };
  /** Funnel of the board where a new lead is being created. */
  newLeadPipelineId?: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: CrmLeadRow | null;
  listOptions: readonly ListOptionRow[];
  leadColumns: readonly CrmLeadColumn[];
  saving: boolean;
  onSave: (values: LeadFormValues) => Promise<void>;
}

export function LeadFormDialog({ open, onOpenChange, lead, listOptions, leadColumns, saving, onSave, relations, existingLeads, newLeadPipelineId }: LeadFormDialogProps) {
  function initialForm() {
    if (lead) return leadToForm(lead);
    const target = relations.pipelines.find((p) => p.id === newLeadPipelineId);
    return emptyForm(target?.id, Array.isArray(target?.stages) && target.stages.length > 0 ? String(target.stages[0]) : undefined);
  }
  const [form, setForm] = useState<LeadFormValues>(initialForm);
  const [noteEntry, setNoteEntry] = useState("");
  const pipeline = relations.pipelines.find((p) => p.id === form.pipeline_id);
  const duplicateMatches = existingLeads.filter((item) => item.id !== lead?.id && ((normalizePhone(form.whatsapp) && normalizePhone(item.whatsapp) === normalizePhone(form.whatsapp)) || (form.email.trim() && item.email.trim().toLowerCase() === form.email.trim().toLowerCase())));

  useEffect(() => {
    if (open) {
      setForm(initialForm());
      setNoteEntry("");
    }
  }, [open, lead]);

  function setField<K extends keyof LeadFormValues>(key: K, value: LeadFormValues[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setCustomField(columnKey: string, value: string) {
    setForm((prev) => ({ ...prev, custom_fields: { ...prev.custom_fields, [columnKey]: value } }));
  }

  function appendNote() {
    const text = noteEntry.trim();
    if (!text) return;
    const stamp = `[${todayIsoDate()}] ${text}`;
    setField("historico", form.historico.trim() ? `${form.historico.trim()}\n${stamp}` : stamp);
    setField("ultimo_contato", todayIsoDate());
    setNoteEntry("");
  }

  function renderSelect(key: ListCategoryKey) {
    const options = key === "etapa_funil" && pipeline && Array.isArray(pipeline.stages) ? pipeline.stages.map(String) : getOptionLabels(listOptions, key);
    const current = String(form[key] ?? "");
    const allOptions = current && !options.includes(current) ? [current, ...options] : options;
    return (
      <div className="space-y-1.5">
        <Label>{LEAD_FIELD_LABELS[key]}</Label>
        <Select value={current || "__empty__"} onValueChange={(v) => setField(key, v === "__empty__" ? "" : v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecionar..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__empty__">—</SelectItem>
            {allOptions.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  /** Older leads may be marked "Sim" without the date or value; show that and let the user undo it. */
  function renderMark(key: "visita_agendada" | "proposta_enviada", missing: boolean, text: string) {
    if (!missing || form[key] !== "Sim") return null;
    return (
      <p className="text-xs text-muted-foreground">
        {text}{" "}
        <button type="button" className="font-medium text-primary hover:underline" onClick={() => setField(key, "Não")}>Desmarcar</button>
      </p>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.nome.trim()) return;
    await onSave(form);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">
            {lead ? `${lead.code ?? "Lead"} — ${lead.nome}` : "Novo Lead"}
          </DialogTitle>
          <DialogDescription>
            Preencha os campos comerciais do empreendimento selecionado. ID, dias sem contato e alerta são automáticos.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Tabs defaultValue="contato">
            <TabsList className={`grid w-full grid-cols-2 ${leadColumns.length > 0 ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
              <TabsTrigger value="contato">Contato</TabsTrigger>
              <TabsTrigger value="qualificacao">Qualificação</TabsTrigger>
              <TabsTrigger value="funil">Etapa & Ação</TabsTrigger>
              <TabsTrigger value="historico">Histórico & Proposta</TabsTrigger>
              {leadColumns.length > 0 ? <TabsTrigger value="extras">Extras ({leadColumns.length})</TabsTrigger> : null}
            </TabsList>

            <TabsContent value="contato" className="grid gap-3 pt-3 sm:grid-cols-2">
              {duplicateMatches.length ? <p role="status" className="rounded-md border border-status-warn bg-status-warn-bg p-3 text-sm text-status-warn sm:col-span-2">Possível duplicidade: {duplicateMatches.map((item) => `${item.code} — ${item.nome}`).join(", ")}</p> : null}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-nome">{LEAD_FIELD_LABELS.nome} *</Label>
                <Input id="lead-nome" value={form.nome} onChange={(e) => setField("nome", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-whatsapp">{LEAD_FIELD_LABELS.whatsapp}</Label>
                <Input id="lead-whatsapp" value={form.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-email">{LEAD_FIELD_LABELS.email}</Label>
                <Input id="lead-email" type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-entrada">{LEAD_FIELD_LABELS.data_entrada}</Label>
                <Input id="lead-entrada" type="date" value={form.data_entrada} onChange={(e) => setField("data_entrada", e.target.value)} />
              </div>
              {renderSelect("origem_lead")}
            </TabsContent>

            <TabsContent value="qualificacao" className="grid gap-3 pt-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>{LEAD_FIELD_LABELS.property_id}</Label><Select value={form.property_id || "__none"} onValueChange={(v) => setField("property_id", v === "__none" ? "" : v)}><SelectTrigger aria-label={LEAD_FIELD_LABELS.property_id}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Não definido</SelectItem>{relations.properties.map((p) => <SelectItem key={p.id} value={p.id}>{p.code} — {p.title}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>{LEAD_FIELD_LABELS.broker_id}</Label><Select value={form.broker_id || "__none"} onValueChange={(v) => { const broker = relations.brokers.find((b) => b.id === v); setField("broker_id", broker?.id ?? ""); setField("responsavel", broker?.name ?? ""); }}><SelectTrigger aria-label={LEAD_FIELD_LABELS.broker_id}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">{!form.broker_id && form.responsavel ? `${form.responsavel} (não vinculado)` : "Não vinculado"}</SelectItem>{relations.brokers.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div>
              {renderSelect("interesse_principal")}
              {renderSelect("tipo_unidade")}
              {renderSelect("faixa_renda")}
              {renderSelect("forma_pagamento")}
              {renderSelect("prazo_compra")}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-nec">{LEAD_FIELD_LABELS.necessidades_criterios}</Label>
                <Textarea id="lead-nec" rows={2} value={form.necessidades_criterios} onChange={(e) => setField("necessidades_criterios", e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-obj">{LEAD_FIELD_LABELS.objecoes_duvidas}</Label>
                <Textarea id="lead-obj" rows={2} value={form.objecoes_duvidas} onChange={(e) => setField("objecoes_duvidas", e.target.value)} />
              </div>
            </TabsContent>

            <TabsContent value="funil" className="grid gap-3 pt-3 sm:grid-cols-2">
              {renderSelect("etapa_funil")}
              {renderSelect("temperatura")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-ultimo">{LEAD_FIELD_LABELS.ultimo_contato}</Label>
                <Input id="lead-ultimo" type="date" value={form.ultimo_contato} onChange={(e) => setField("ultimo_contato", e.target.value)} />
              </div>
              {renderSelect("proxima_acao")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-visita-data">{LEAD_FIELD_LABELS.data_visita}</Label>
                <Input id="lead-visita-data" type="date" value={form.data_visita} onChange={(e) => { setField("data_visita", e.target.value); setField("visita_agendada", e.target.value ? "Sim" : "Não"); }} />
                {renderMark("visita_agendada", !form.data_visita, "Marcada como agendada, sem data.")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-perda">{LEAD_FIELD_LABELS.motivo_perda_pausa}</Label>
                <Input id="lead-perda" value={form.motivo_perda_pausa} onChange={(e) => setField("motivo_perda_pausa", e.target.value)} required={form.etapa_funil === (pipeline?.lost_stage ?? "Perdido")} />
              </div>
            </TabsContent>

            <TabsContent value="historico" className="space-y-3 pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="lead-valor">{LEAD_FIELD_LABELS.valor_proposta} (R$)</Label>
                  <Input
                    id="lead-valor"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.valor_proposta}
                    onChange={(e) => { setField("valor_proposta", e.target.value); setField("proposta_enviada", e.target.value ? "Sim" : "Não"); }}
                    placeholder="350000"
                  />
                  {renderMark("proposta_enviada", !form.valor_proposta, "Marcada como enviada, sem valor.")}
                </div>
              </div>

              <div className="space-y-1.5 rounded-md border border-border bg-secondary/40 p-3">
                <Label htmlFor="new-history">Acrescentar interação ao histórico</Label>
                <div className="flex gap-2">
                  <Input
                    id="new-history"
                    value={noteEntry}
                    onChange={(e) => setNoteEntry(e.target.value)}
                    placeholder="Ex: WhatsApp — enviou planta de 64m², interessado em visitar sábado"
                  />
                  <Button type="button" variant="secondary" onClick={appendNote}>
                    <PlusCircle className="mr-1.5 h-4 w-4" />
                    Adicionar
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-hist">{LEAD_FIELD_LABELS.historico}</Label>
                <Textarea id="lead-hist" rows={5} value={form.historico} onChange={(e) => setField("historico", e.target.value)} />
              </div>
            </TabsContent>

            {leadColumns.length > 0 ? (
              <TabsContent value="extras" className="grid gap-3 pt-3 sm:grid-cols-2">
                {leadColumns.map((col) => (
                  <div key={col.id} className="space-y-1.5">
                    <Label htmlFor={`custom-${col.column_key}`}>{col.label}</Label>
                    {col.data_type === "select" ? <select
                      id={`custom-${col.column_key}`} value={form.custom_fields[col.column_key] ?? ""}
                      onChange={(e) => setCustomField(col.column_key, e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-ring">
                      <option value="">Selecione...</option>
                      {(col.selection_options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                    </select> : <Input
                      id={`custom-${col.column_key}`}
                      type={col.data_type === "number" ? "number" : col.data_type === "date" ? "date" : "text"}
                      step={col.data_type === "number" ? "any" : undefined}
                      value={form.custom_fields[col.column_key] ?? ""}
                      onChange={(e) => setCustomField(col.column_key, e.target.value)}
                    />}
                  </div>
                ))}
              </TabsContent>
            ) : null}
          </Tabs>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {lead ? "Salvar alterações" : "Cadastrar lead"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}