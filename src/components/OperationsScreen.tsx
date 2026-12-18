import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Eye, History, Images, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AuditDialog } from "@/components/AuditDialog";
import { PropertyFilesDialog } from "@/components/PropertyFilesDialog";
import { ActivityCalendar } from "@/components/ActivityCalendar";
import { defaultStartForDay } from "@/lib/activity-calendar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import { DEFINITIONS, text, type RecordRow, type Resource, type FieldDefinition, type Lookups } from "@/lib/operations";
import { operationOptions, lookupOptions } from "@/lib/operations-queries";
import { mutateOperationFn, setDistributionFn } from "@/lib/operations.functions";
import { workspacesQueryOptions } from "@/lib/crm-queries";

type Draft = Record<string, string | boolean>;
function toDraft(resource: Resource, record: RecordRow | null): Draft {
  const draft: Draft = {};
  for (const field of DEFINITIONS[resource].fields) {
    const value = record?.[field.key];
    if (field.type === "checkbox") draft[field.key] = typeof value === "boolean" ? value : field.default ?? false;
    else if (field.type === "stages" || field.type === "events") draft[field.key] = Array.isArray(value) ? value.join("\n") : String(field.default ?? "");
    else if (field.type === "datetime-local" && typeof value === "string") {
      const date = new Date(value);
      draft[field.key] = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    } else draft[field.key] = value === null || value === undefined ? String(field.default ?? (field.type === "date" && field.key === "received_on" ? new Date().toISOString().slice(0, 10) : "")) : String(value);
  }
  return draft;
}
function renderValue(row: RecordRow, field: FieldDefinition | undefined, key: string, lookups: Lookups) {
  if (typeof row[key] === "boolean") return row[key] ? "Sim" : "Não";
  if (Array.isArray(row[key])) return row[key].join(", ");
  const value = text(row, key);
  if (field?.lookup) return lookups[field.lookup].find((item) => item.id === value)?.label ?? "—";
  if (["sale_price", "rental_price", "offered_value"].includes(key)) return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  if (key.endsWith("_at") && value) return new Date(value).toLocaleString("pt-BR");
  if ((field?.type === "date") && value) return value.split("-").reverse().join("/");
  return value || "—";
}
export function OperationsScreen({ resource, embedded = false }: { resource: Resource; embedded?: boolean }) {
  const definition = DEFINITIONS[resource];
  const { workspaceId, workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1), [search, setSearch] = useState(""), [searchDraft, setSearchDraft] = useState("");
  const [status, setStatus] = useState("ALL");
  const { data } = useSuspenseQuery(operationOptions(workspaceId, resource, page, search, status === "ALL" ? undefined : status));
  const { data: lookups } = useSuspenseQuery(lookupOptions(workspaceId));
  const mutate = useServerFn(mutateOperationFn), setDistribution = useServerFn(setDistributionFn);
  const [editing, setEditing] = useState<RecordRow | null>(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>({}), [filesProperty, setFilesProperty] = useState<RecordRow | null>(null), [auditId, setAuditId] = useState<string | null>(null);
  const [secret, setSecret] = useState("");
  const [viewing, setViewing] = useState<RecordRow | null>(null);
  const statusField = definition.fields.find((f) => f.key === "status");
  async function refresh() { await queryClient.invalidateQueries({ queryKey: ["crm"] }); }
  function edit(record: RecordRow | null, defaults: Draft = {}) { setEditing(record); setDraft({ ...toDraft(resource, record), ...defaults }); setOpen(true); }
  const [layout, setLayout] = useState<"calendario" | "lista">("calendario");
  const showCalendar = resource === "atividades" && layout === "calendario";
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const field of definition.fields) {
        const raw = draft[field.key] ?? "";
        if (field.type === "stages" || field.type === "events") payload[field.key] = String(raw).split("\n").map((v) => v.trim()).filter(Boolean);
        else if (field.type === "number") payload[field.key] = raw === "" && ["latitude", "longitude"].includes(field.key) ? null : Number(raw);
        else if (field.type === "datetime-local") payload[field.key] = raw ? new Date(String(raw)).toISOString() : null;
        else if (field.lookup || ["user_id", "due_on"].includes(field.key)) payload[field.key] = raw || null;
        else payload[field.key] = raw;
      }
      const result = await mutate({ data: { workspaceId, resource, action: editing ? "update" : "create", id: editing?.id ?? null, payload } });
      if (result['signing_secret']) setSecret(String(result['signing_secret']));
      setOpen(false); await refresh(); toast.success("Registro salvo.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  function renderField(field: FieldDefinition) {
    const value = draft[field.key] ?? "";
    const update = (v: string | boolean) => setDraft((current) => ({ ...current, [field.key]: v }));
    if (field.type === "checkbox") return <div className="flex items-center gap-2 py-3"><Checkbox id={`op-${field.key}`} checked={value === true} onCheckedChange={(v) => update(v === true)} /><Label htmlFor={`op-${field.key}`}>{field.label}</Label></div>;
    if (field.type === "select") {
      const options = field.lookup ? lookups[field.lookup].map((item) => ({ value: item.id, label: item.label, inactive: item.inactive })) : (field.options ?? []).map((item) => ({ value: item, label: item, inactive: false }));
      return <div className="space-y-2"><Label>{field.label}{field.required ? " *" : ""}</Label><Select value={String(value) || "__none"} onValueChange={(v) => update(v === "__none" ? "" : v)}><SelectTrigger aria-label={field.label}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">—</SelectItem>{options.map((option) => <SelectItem key={option.value} value={option.value} disabled={option.inactive === true}>{option.label}</SelectItem>)}</SelectContent></Select></div>;
    }
    return <div className={`space-y-2 ${["textarea", "stages", "events"].includes(field.type ?? "") ? "sm:col-span-2" : ""}`}><Label htmlFor={`op-${field.key}`}>{field.label}{field.required ? " *" : ""}</Label>{["textarea", "stages", "events"].includes(field.type ?? "") ? <Textarea id={`op-${field.key}`} value={String(value)} onChange={(e) => update(e.target.value)} required={field.required} rows={field.type === "stages" ? 8 : 3} /> : <Input id={`op-${field.key}`} type={field.type ?? (field.key === "email" ? "email" : "text")} value={String(value)} onChange={(e) => update(e.target.value)} required={field.required} step={field.type === "number" ? "any" : undefined} min={field.type === "number" && !["latitude", "longitude"].includes(field.key) ? 0 : undefined} maxLength={field.type === "number" ? undefined : 200} />}</div>;
  }
  return <div className="mx-auto max-w-[1500px] space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4"><div>{embedded ? null : <><p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">{workspace.name}</p><h1 className="mt-1 text-3xl font-semibold">{definition.title}</h1></>}<p className="mt-2 text-sm text-muted-foreground">{data.total} registros</p></div>{data.access.canEdit ? <Button onClick={() => edit(null)}><Plus className="mr-2 h-4 w-4" />Adicionar {definition.singular}</Button> : null}</header>
    {resource === "corretores" && data.access.isOwner ? <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"><Label htmlFor="automatic-distribution">Distribuição automática de novos leads</Label><Switch id="automatic-distribution" checked={workspace.distribution_enabled} disabled={busy} onCheckedChange={async (enabled) => { setBusy(true); try { await setDistribution({ data: { workspaceId, enabled } }); await queryClient.invalidateQueries(workspacesQueryOptions); toast.success(enabled ? "Distribuição automática ativada." : "Distribuição automática desativada."); } catch (err) { toast.error(err instanceof Error ? err.message : "Erro ao alterar."); } finally { setBusy(false); } }} /></div> : null}
    {resource === "atividades" ? <div className="flex gap-2" role="group" aria-label="Forma de exibição"><Button size="sm" variant={layout === "calendario" ? "default" : "outline"} aria-pressed={layout === "calendario"} onClick={() => setLayout("calendario")}>Calendário</Button><Button size="sm" variant={layout === "lista" ? "default" : "outline"} aria-pressed={layout === "lista"} onClick={() => setLayout("lista")}>Lista</Button></div> : null}
    {showCalendar ? <ActivityCalendar workspaceId={workspaceId} lookups={lookups} canEdit={data.access.canEdit} onOpen={(row) => (data.access.canEdit ? edit(row) : setViewing(row))} onCreate={(day) => edit(null, { starts_at: defaultStartForDay(day) })} /> : <>
    <div className="flex flex-wrap items-center gap-3"><form className="flex min-w-0 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(searchDraft); setPage(1); }}><Input value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} aria-label="Buscar registros" placeholder="Buscar..." className="max-w-md" /><Button type="submit" variant="outline" size="icon" aria-label="Buscar" title="Buscar"><Search className="h-4 w-4" /></Button></form>{statusField ? <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger className="w-48" aria-label="Filtrar status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">Todos os status</SelectItem>{statusField.options?.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select> : null}</div>
    <div className="overflow-x-auto rounded-lg border border-border bg-card"><Table><TableHeader><TableRow>{definition.columns.map((key) => <TableHead key={key} className="whitespace-nowrap">{definition.fields.find((f) => f.key === key)?.label ?? (key === "recorded_at" ? "Registro" : key)}</TableHead>)}<TableHead className="text-right">Ações</TableHead></TableRow></TableHeader><TableBody>{data.rows.length === 0 ? <TableRow><TableCell colSpan={definition.columns.length + 1} className="py-14 text-center text-muted-foreground">Nenhum registro encontrado.</TableCell></TableRow> : data.rows.map((row) => <TableRow key={row.id}>{definition.columns.map((key) => <TableCell key={key} className="max-w-64 text-sm"><span className="block truncate" title={renderValue(row, definition.fields.find((f) => f.key === key), key, lookups)}>{key === "status" ? <Badge variant="outline">{renderValue(row, definition.fields.find((f) => f.key === key), key, lookups)}</Badge> : renderValue(row, definition.fields.find((f) => f.key === key), key, lookups)}</span></TableCell>)}<TableCell className="whitespace-nowrap text-right"><Button variant="ghost" size="icon" aria-label={`Ver ${text(row, "title") || text(row, "name") || definition.singular}`} title="Ver detalhes" onClick={() => setViewing(row)}><Eye className="h-4 w-4" /></Button>{resource === "imoveis" ? <Button variant="ghost" size="icon" aria-label={`Arquivos de ${text(row, "title")}`} title="Fotos, vídeos e documentos" onClick={() => setFilesProperty(row)}><Images className="h-4 w-4" /></Button> : null}{data.access.isOwner ? <Button variant="ghost" size="icon" aria-label="Histórico de alterações" title="Histórico de alterações" onClick={() => setAuditId(row.id)}><History className="h-4 w-4" /></Button> : null}{data.access.canEdit ? <><Button variant="ghost" size="icon" aria-label={`Editar ${text(row, "title") || text(row, "name") || definition.singular}`} title="Editar" onClick={() => edit(row)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" disabled={busy} aria-label="Excluir registro" title="Excluir" onClick={async () => { if (!confirm("Excluir este registro? Esta ação não pode ser desfeita.")) return; setBusy(true); try { await mutate({ data: { workspaceId, resource, action: "delete", id: row.id, payload: {} } }); await refresh(); toast.success("Registro excluído."); } catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível excluir."); } finally { setBusy(false); } }}><Trash2 className="h-4 w-4 text-destructive" /></Button></> : null}</TableCell></TableRow>)}</TableBody></Table></div>
    <div className="flex items-center justify-end gap-3"><span className="text-xs text-muted-foreground">Página {page} de {Math.max(1, Math.ceil(data.total / data.limit))}</span><Button variant="outline" size="icon" disabled={page <= 1} aria-label="Página anterior" onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button><Button variant="outline" size="icon" disabled={page * data.limit >= data.total} aria-label="Próxima página" onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button></div>
    </>}
    <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Editar" : "Adicionar"} {definition.singular}</DialogTitle></DialogHeader><form onSubmit={(e) => void save(e)} className="space-y-5"><div className="grid gap-4 sm:grid-cols-2">{definition.fields.map((field) => <div key={field.key} className={["textarea", "stages", "events"].includes(field.type ?? "") ? "sm:col-span-2" : ""}>{renderField(field)}</div>)}</div><DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button></DialogFooter></form></DialogContent></Dialog>
    <Dialog open={!!viewing} onOpenChange={(value) => { if (!value) setViewing(null); }}><DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{viewing ? text(viewing, "title") || text(viewing, "name") || definition.title : definition.title}</DialogTitle></DialogHeader>{viewing ? <dl className="grid gap-5 sm:grid-cols-2">{definition.fields.map((field) => <div key={field.key} className={['textarea', 'stages', 'events'].includes(field.type ?? '') ? 'sm:col-span-2' : ''}><dt className="text-xs text-muted-foreground">{field.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{renderValue(viewing, field, field.key, lookups)}</dd></div>)}</dl> : null}</DialogContent></Dialog>
    <Dialog open={!!secret} onOpenChange={(value) => { if (!value) setSecret(""); }}><DialogContent><DialogHeader><DialogTitle>Segredo de assinatura do webhook</DialogTitle></DialogHeader><Input value={secret} readOnly aria-label="Segredo de assinatura" /><Button onClick={() => void navigator.clipboard.writeText(secret)}>Copiar segredo</Button></DialogContent></Dialog>
    <PropertyFilesDialog workspaceId={workspaceId} property={filesProperty} onClose={() => setFilesProperty(null)} canEdit={data.access.canEdit} />
    <AuditDialog workspaceId={workspaceId} recordId={auditId} onClose={() => setAuditId(null)} />
  </div>;
}