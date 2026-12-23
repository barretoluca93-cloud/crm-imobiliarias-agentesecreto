import { useEffect, useState, type FormEvent } from "react";
import { Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { todayIsoDate, type CrmLeadColumn, type CrmLeadRow, type ListCategoryKey } from "@/lib/crm-constants";
import { getOptionLabels, type ListOptionRow } from "@/lib/crm-queries";
import { normalizePhone } from "@/lib/crm-insights";
import { FIELD_MESSAGES, formatPersonName, normalizeWhatsapp } from "@/lib/field-rules";
import { LEAD_ERROR_TABS, leadFormErrors, type LeadFormErrors } from "@/lib/lead-form-rules";

export interface LeadFormValues {
  property_id: string;
  broker_id: string;
  pipeline_id: string;
  data_entrada: string;
  nome: string;
  whatsapp: string;
  email: string;
  origem_lead: string;
  campanha_anuncio: string;
  interesse_principal: string;
  tipo_unidade: string;
  finalidade: string;
  faixa_renda: string;
  forma_pagamento: string;
  possui_fgts: string;
  prazo_compra: string;
  etapa_funil: string;
  temperatura: string;
  ultimo_contato: string;
  proxima_acao: string;
  data_proxima_acao: string;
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

function emptyForm(): LeadFormValues {
  return {
    property_id: "", broker_id: "", pipeline_id: "",
    data_entrada: todayIsoDate(),
    nome: "",
    whatsapp: "",
    email: "",
    origem_lead: "WhatsApp",
    campanha_anuncio: "",
    interesse_principal: "Morar",
    tipo_unidade: "",
    finalidade: "Moradia própria",
    faixa_renda: "",
    forma_pagamento: "",
    possui_fgts: "Não informado",
    prazo_compra: "",
    etapa_funil: "Novo lead",
    temperatura: "Morno",
    ultimo_contato: todayIsoDate(),
    proxima_acao: "Enviar apresentação",
    data_proxima_acao: todayIsoDate(),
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
    nome: formatPersonName(lead.nome),
    whatsapp: normalizeWhatsapp(lead.whatsapp) ?? lead.whatsapp,
    email: lead.email,
    origem_lead: lead.origem_lead,
    campanha_anuncio: lead.campanha_anuncio,
    interesse_principal: lead.interesse_principal,
    tipo_unidade: lead.tipo_unidade,
    finalidade: lead.finalidade,
    faixa_renda: lead.faixa_renda,
    forma_pagamento: lead.forma_pagamento,
    possui_fgts: lead.possui_fgts,
    prazo_compra: lead.prazo_compra,
    etapa_funil: lead.etapa_funil,
    temperatura: lead.temperatura,
    ultimo_contato: lead.ultimo_contato ?? "",
    proxima_acao: lead.proxima_acao,
    data_proxima_acao: lead.data_proxima_acao ?? "",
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
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: CrmLeadRow | null;
  listOptions: readonly ListOptionRow[];
  leadColumns: readonly CrmLeadColumn[];
  saving: boolean;
  onSave: (values: LeadFormValues) => Promise<void>;
}

export function LeadFormDialog({ open, onOpenChange, lead, listOptions, leadColumns, saving, onSave, relations, existingLeads }: LeadFormDialogProps) {
  const [form, setForm] = useState<LeadFormValues>(() => (lead ? leadToForm(lead) : emptyForm()));
  const [noteEntry, setNoteEntry] = useState("");
  const [errors, setErrors] = useState<LeadFormErrors>({});
  const [tab, setTab] = useState("contato");
  const pipeline = relations.pipelines.find((p) => p.id === form.pipeline_id);
  const duplicateMatches = existingLeads.filter((item) => item.id !== lead?.id && ((normalizePhone(form.whatsapp) && normalizePhone(item.whatsapp) === normalizePhone(form.whatsapp)) || (form.email.trim() && item.email.trim().toLowerCase() === form.email.trim().toLowerCase())));

  useEffect(() => {
    if (open) {
      setForm(lead ? leadToForm(lead) : emptyForm());
      setNoteEntry("");
      setErrors({});
      setTab("contato");
    }
  }, [open, lead]);

  function setField<K extends keyof LeadFormValues>(key: K, value: LeadFormValues[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors(({ [key]: _cleared, ...rest }) => rest);
  }

  function renderError(key: keyof LeadFormValues) {
    return errors[key] ? <p id={`lead-error-${key}`} role="alert" className="text-xs text-destructive">{errors[key]}</p> : null;
  }

  function errorProps(key: keyof LeadFormValues) {
    return errors[key] ? { "aria-invalid": true, "aria-describedby": `lead-error-${key}`, className: "border-destructive" } : {};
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

  function renderSelect(label: string, key: keyof LeadFormValues, category: ListCategoryKey) {
    const options = key === "etapa_funil" && pipeline && Array.isArray(pipeline.stages) ? pipeline.stages.map(String) : getOptionLabels(listOptions, category);
    const current = String(form[key] ?? "");
    const allOptions = current && !options.includes(current) ? [current, ...options] : options;
    return (
      <div className="space-y-1.5">
        <Label>{label}</Label>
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // Enviar com Enter não tira o foco do campo, então a formatação é refeita aqui.
    const values = { ...form, nome: formatPersonName(form.nome), whatsapp: normalizeWhatsapp(form.whatsapp) ?? form.whatsapp, email: form.email.trim() };
    const found = leadFormErrors(values, lead ? leadToForm(lead) : null, { today: todayIsoDate(), lostStage: pipeline?.lost_stage ?? "Perdido" });
    setForm(values);
    setErrors(found);
    const first = (Object.keys(LEAD_ERROR_TABS) as (keyof LeadFormValues)[]).find((key) => found[key]);
    if (first) {
      setTab(LEAD_ERROR_TABS[first] ?? "contato");
      return;
    }
    await onSave(values);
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

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className={`grid w-full grid-cols-2 ${leadColumns.length > 0 ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
              <TabsTrigger value="contato">Contato</TabsTrigger>
              <TabsTrigger value="qualificacao">Qualificação</TabsTrigger>
              <TabsTrigger value="funil">Funil & Ação</TabsTrigger>
              <TabsTrigger value="historico">Histórico & Proposta</TabsTrigger>
              {leadColumns.length > 0 ? <TabsTrigger value="extras">Extras ({leadColumns.length})</TabsTrigger> : null}
            </TabsList>

            <TabsContent value="contato" className="grid gap-3 pt-3 sm:grid-cols-2">
              {duplicateMatches.length ? <p role="status" className="rounded-md border border-status-warn bg-status-warn-bg p-3 text-sm text-status-warn sm:col-span-2">Possível duplicidade: {duplicateMatches.map((item) => `${item.code} — ${item.nome}`).join(", ")}</p> : null}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-nome">Nome do lead *</Label>
                <Input id="lead-nome" value={form.nome} onChange={(e) => setField("nome", e.target.value)} onBlur={() => setForm((prev) => ({ ...prev, nome: formatPersonName(prev.nome) }))} required {...errorProps("nome")} />
                {renderError("nome")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-whatsapp">WhatsApp</Label>
                <Input id="lead-whatsapp" value={form.whatsapp} type="tel" inputMode="numeric" onChange={(e) => setField("whatsapp", e.target.value)} onBlur={() => { const normalized = normalizeWhatsapp(form.whatsapp); if (normalized !== null) setField("whatsapp", normalized); else setErrors((prev) => ({ ...prev, whatsapp: FIELD_MESSAGES.phone })); }} placeholder="11987654321" {...errorProps("whatsapp")} />
                {renderError("whatsapp")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-email">E-mail</Label>
                <Input id="lead-email" type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} {...errorProps("email")} />
                {renderError("email")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-entrada">Data de entrada</Label>
                <Input id="lead-entrada" type="date" value={form.data_entrada} onChange={(e) => setField("data_entrada", e.target.value)} {...errorProps("data_entrada")} />
                {renderError("data_entrada")}
              </div>
              {renderSelect("Origem do lead", "origem_lead", "origem_lead")}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-campanha">Campanha / anúncio</Label>
                <Input id="lead-campanha" value={form.campanha_anuncio} onChange={(e) => setField("campanha_anuncio", e.target.value)} />
              </div>
            </TabsContent>

            <TabsContent value="qualificacao" className="grid gap-3 pt-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label>Imóvel de interesse</Label><Select value={form.property_id || "__none"} onValueChange={(v) => setField("property_id", v === "__none" ? "" : v)}><SelectTrigger aria-label="Imóvel de interesse"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Não definido</SelectItem>{relations.properties.map((p) => <SelectItem key={p.id} value={p.id}>{p.code} — {p.title}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label>Corretor vinculado</Label><Select value={form.broker_id || "__none"} onValueChange={(v) => { const broker = relations.brokers.find((b) => b.id === v); setField("broker_id", broker?.id ?? ""); if (broker) setField("responsavel", broker.name); }}><SelectTrigger aria-label="Corretor vinculado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Não vinculado</SelectItem>{relations.brokers.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div>
              {renderSelect("Interesse principal", "interesse_principal", "interesse_principal")}
              {renderSelect("Tipo de unidade", "tipo_unidade", "tipo_unidade")}
              {renderSelect("Finalidade", "finalidade", "finalidade")}
              {renderSelect("Faixa de renda familiar", "faixa_renda", "faixa_renda")}
              {renderSelect("Forma de pagamento", "forma_pagamento", "forma_pagamento")}
              {renderSelect("Possui FGTS?", "possui_fgts", "possui_fgts")}
              {renderSelect("Prazo para compra", "prazo_compra", "prazo_compra")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-resp">Responsável</Label>
                <Input id="lead-resp" value={form.responsavel} onChange={(e) => setField("responsavel", e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-nec">Necessidades e critérios</Label>
                <Textarea id="lead-nec" rows={2} value={form.necessidades_criterios} onChange={(e) => setField("necessidades_criterios", e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lead-obj">Objeções / dúvidas</Label>
                <Textarea id="lead-obj" rows={2} value={form.objecoes_duvidas} onChange={(e) => setField("objecoes_duvidas", e.target.value)} />
              </div>
            </TabsContent>

            <TabsContent value="funil" className="grid gap-3 pt-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2"><Label>Funil comercial</Label><Select value={form.pipeline_id || "__legacy"} onValueChange={(v) => { const p = relations.pipelines.find((item) => item.id === v); setField("pipeline_id", p?.id ?? ""); const stages = p && Array.isArray(p.stages) ? p.stages.map(String) : getOptionLabels(listOptions, "etapa_funil"); setField("etapa_funil", stages[0] ?? "Novo lead"); }}><SelectTrigger aria-label="Funil comercial"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__legacy">Funil atual da planilha</SelectItem>{relations.pipelines.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
              {renderSelect("Etapa do funil", "etapa_funil", "etapa_funil")}
              {renderSelect("Temperatura", "temperatura", "temperatura")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-ultimo">Último contato</Label>
                <Input id="lead-ultimo" type="date" value={form.ultimo_contato} onChange={(e) => setField("ultimo_contato", e.target.value)} {...errorProps("ultimo_contato")} />
                {renderError("ultimo_contato")}
              </div>
              {renderSelect("Próxima ação", "proxima_acao", "proxima_acao")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-prox-data">Data da próxima ação</Label>
                <Input id="lead-prox-data" type="date" value={form.data_proxima_acao} onChange={(e) => setField("data_proxima_acao", e.target.value)} />
              </div>
              {renderSelect("Visita agendada?", "visita_agendada", "visita_agendada")}
              <div className="space-y-1.5">
                <Label htmlFor="lead-visita-data">Data da visita</Label>
                <Input id="lead-visita-data" type="date" value={form.data_visita} onChange={(e) => setField("data_visita", e.target.value)} {...errorProps("data_visita")} />
                {renderError("data_visita")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lead-perda">Motivo de perda / pausa</Label>
                <Input id="lead-perda" value={form.motivo_perda_pausa} onChange={(e) => setField("motivo_perda_pausa", e.target.value)} required={form.etapa_funil === (pipeline?.lost_stage ?? "Perdido")} {...errorProps("motivo_perda_pausa")} />
                {renderError("motivo_perda_pausa")}
              </div>
            </TabsContent>

            <TabsContent value="historico" className="space-y-3 pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {renderSelect("Proposta enviada?", "proposta_enviada", "proposta_enviada")}
                <div className="space-y-1.5">
                  <Label htmlFor="lead-valor">Valor da proposta (R$)</Label>
                  <Input
                    id="lead-valor"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.valor_proposta}
                    onChange={(e) => setField("valor_proposta", e.target.value)}
                    placeholder="350000"
                    {...errorProps("valor_proposta")}
                  />
                  {renderError("valor_proposta")}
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
                <Label htmlFor="lead-hist">Resumo da conversa / histórico</Label>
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