import { todayIsoDate } from "@/lib/crm-constants";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  CONVERSATION_STATUSES,
  conversationsToSheet,
  type AgentConversation,
  type ConversationInput,
  type ConversationSheetRow,
  type ConversationSummary,
} from "@/lib/agent-conversations";
import {
  deleteAgentConversationFn,
  exportAgentConversationsFn,
  getAgentConversationFn,
  listAgentConversationsFn,
  saveAgentConversationFn,
} from "@/lib/agent-conversations.functions";
import { workspaceQueryOptions } from "@/lib/crm-queries";
import { downloadData, recordsToCsv } from "@/lib/export-data";

const PAGE_SIZES = [25, 50, 100] as const;
type Status = (typeof CONVERSATION_STATUSES)[number];
type Filters = { search: string; status: string; leadId: string; from: string; to: string };
type Draft = Omit<ConversationInput, "external_id" | "occurred_at" | "status"> & {
  external_id: string;
  occurred_at: string;
  status: Status;
};

const SHEET_HEADERS = [
  "Data",
  "Lead",
  "Agente",
  "Canal",
  "ID externo",
  "Resumo",
  "Sentimento inicial",
  "Sentimento final",
  "Dicas de melhoria",
  "Resolução",
  "Status",
] as const;

const emptyFilters: Filters = { search: "", status: "ALL", leadId: "ALL", from: "", to: "" };
const formatDate = (value: string) =>
  new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
function toLocalInput(value?: string) {
  const date = value ? new Date(value) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function toDraft(row: AgentConversation | null): Draft {
  return {
    lead_id: row?.lead_id ?? "",
    agent_name: row?.agent_name ?? "",
    external_id: row?.external_id ?? "",
    occurred_at: toLocalInput(row?.occurred_at),
    channel: row?.channel ?? "",
    conversation: row?.conversation ?? "",
    summary: row?.summary ?? "",
    initial_sentiment: row?.initial_sentiment ?? "Não informado",
    final_sentiment: row?.final_sentiment ?? "Não informado",
    improvement_tips: row?.improvement_tips ?? "",
    resolution: row?.resolution ?? "",
    status: (row?.status as Status | undefined) ?? "Pendente",
  };
}
const statusVariant = (status: string) =>
  status === "Resolvida" ? "default" : status === "Encaminhada" ? "secondary" : "outline";

export function AgentConversationsPanel({ showTitle = true }: { showTitle?: boolean }) {
  const { workspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const { data: base } = useSuspenseQuery(workspaceQueryOptions(workspaceId));
  const leadName = (id: string) => {
    const lead = base.leads.find((l) => l.id === id);
    return lead ? `${lead.code ? `${lead.code} — ` : ""}${lead.nome}` : "Lead removido";
  };
  const [filters, setFilters] = useState<Filters>(emptyFilters),
    [searchDraft, setSearchDraft] = useState(""),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState<number>(25),
    [exporting, setExporting] = useState(false);
  const list = useServerFn(listAgentConversationsFn),
    getOne = useServerFn(getAgentConversationFn),
    save = useServerFn(saveAgentConversationFn),
    remove = useServerFn(deleteAgentConversationFn),
    exportAll = useServerFn(exportAgentConversationsFn);
  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["crm", "agent-conversations", workspaceId, filters, page, pageSize],
    placeholderData: keepPreviousData,
    queryFn: () =>
      list({
        data: {
          workspaceId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          search: filters.search,
          ...(filters.status !== "ALL" ? { status: filters.status as Status } : {}),
          ...(filters.leadId !== "ALL" ? { lead_id: filters.leadId } : {}),
          ...(filters.from ? { from: filters.from } : {}),
          ...(filters.to ? { to: filters.to } : {}),
        },
      }),
  });
  const [viewing, setViewing] = useState<AgentConversation | null>(null),
    [editing, setEditing] = useState<AgentConversation | null>(null);
  const [formOpen, setFormOpen] = useState(false),
    [draft, setDraft] = useState<Draft>(toDraft(null)),
    [busy, setBusy] = useState(false);
  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["crm", "agent-conversations", workspaceId] });
  }
  async function load(row: ConversationSummary) {
    try {
      return await getOne({ data: { workspaceId, id: row.id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível abrir a conversa.");
      return null;
    }
  }
  async function open(row: ConversationSummary) {
    const full = await load(row);
    if (full) setViewing(full);
  }
  async function edit(row: ConversationSummary | null) {
    const full = row ? await load(row) : null;
    if (row && !full) return;
    setEditing(full);
    setDraft(toDraft(full));
    setFormOpen(true);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.lead_id) {
      toast.error("Escolha o lead da conversa.");
      return;
    }
    setBusy(true);
    try {
      const payload: ConversationInput = {
        ...draft,
        external_id: draft.external_id.trim() || null,
        occurred_at: new Date(draft.occurred_at).toISOString(),
      };
      await save({ data: { workspaceId, ...(editing ? { id: editing.id } : {}), payload } });
      setFormOpen(false);
      await refresh();
      toast.success("Conversa salva.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  async function exportSheet() {
    setExporting(true);
    try {
      const result = await exportAll({
        data: {
          workspaceId,
          search: filters.search,
          ...(filters.status !== "ALL" ? { status: filters.status as Status } : {}),
          ...(filters.leadId !== "ALL" ? { lead_id: filters.leadId } : {}),
          ...(filters.from ? { from: filters.from } : {}),
          ...(filters.to ? { to: filters.to } : {}),
        },
      });
      if (result.rows.length === 0) {
        toast.info("Nenhuma conversa para exportar com estes filtros.");
        return;
      }
      const stamp = todayIsoDate();
      downloadData(
        `conversas-do-agente-${stamp}.csv`,
        recordsToCsv(conversationsToSheet(result.rows, leadName)),
        "text/csv;charset=utf-8",
      );
      toast.success(
        result.truncated
          ? `Exportadas as primeiras ${result.rows.length} conversas.`
          : `${result.rows.length} conversa${result.rows.length === 1 ? "" : "s"} exportada${result.rows.length === 1 ? "" : "s"}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível exportar.");
    } finally {
      setExporting(false);
    }
  }
  async function destroy(row: ConversationSummary) {
    if (!confirm("Excluir esta conversa? Esta ação não pode ser desfeita.")) return;
    setBusy(true);
    try {
      await remove({ data: { workspaceId, id: row.id } });
      await refresh();
      toast.success("Conversa excluída.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
    }
  }

  const rows = (data?.rows ?? []) as ConversationSheetRow[],
    total = data?.total ?? 0,
    access = data?.access;
  const counts = CONVERSATION_STATUSES.map((status) => ({
    status,
    count: rows.filter((r) => r.status === status).length,
  }));
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(emptyFilters);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {showTitle ? <h2 className="text-lg font-semibold">Conversas do agente</h2> : null}
          <p className="mt-1 text-sm text-muted-foreground">
            {isPending
              ? "Carregando..."
              : `${total} conversa${total === 1 ? "" : "s"}${hasFilters ? " com estes filtros" : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={exporting || total === 0}
            onClick={() => void exportSheet()}
          >
            <Download className="mr-2 h-4 w-4" />
            {exporting ? "Exportando..." : "Exportar planilha (CSV)"}
          </Button>
          {access?.canEdit ? (
            <Button onClick={() => void edit(null)}>
              <Plus className="mr-2 h-4 w-4" />
              Registrar conversa
            </Button>
          ) : null}
        </div>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <form
          className="flex min-w-56 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ search: searchDraft.trim() });
          }}
        >
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            aria-label="Buscar conversas"
            placeholder="Buscar por agente, resumo ou identificador..."
            className="max-w-md"
            maxLength={200}
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar" title="Buscar">
            <Search className="h-4 w-4" />
          </Button>
        </form>
        <Select value={filters.status} onValueChange={(status) => update({ status })}>
          <SelectTrigger className="w-44" aria-label="Filtrar status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            {CONVERSATION_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.leadId} onValueChange={(leadId) => update({ leadId })}>
          <SelectTrigger className="w-56" aria-label="Filtrar lead">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os leads</SelectItem>
            {base.leads.map((l) => (
              <SelectItem key={l.id} value={l.id}>
                {leadName(l.id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="space-y-1">
          <Label htmlFor="conv-from" className="text-xs">
            Desde
          </Label>
          <Input
            id="conv-from"
            type="date"
            className="w-40"
            value={filters.from}
            onChange={(e) => update({ from: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="conv-to" className="text-xs">
            Até
          </Label>
          <Input
            id="conv-to"
            type="date"
            className="w-40"
            min={filters.from || undefined}
            value={filters.to}
            onChange={(e) => update({ to: e.target.value })}
          />
        </div>
        {hasFilters ? (
          <Button
            variant="ghost"
            onClick={() => {
              setSearchDraft("");
              update(emptyFilters);
            }}
          >
            Limpar filtros
          </Button>
        ) : null}
      </div>
      {rows.length ? (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {counts.map((c) => (
            <span key={c.status} className="rounded-md border border-border px-2 py-1">
              {c.status}: <strong className="text-foreground">{c.count}</strong>
            </span>
          ))}
          <span className="px-1 py-1">nesta página</span>
        </div>
      ) : null}
      {isError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 p-4 text-sm text-destructive"
        >
          {error instanceof Error ? error.message : "Não foi possível carregar as conversas."}
        </p>
      ) : null}
      <div
        className={`max-h-[70vh] overflow-auto rounded-lg border border-border bg-card ${isFetching && !isPending ? "opacity-70" : ""}`}
      >
        <table className="crm-sheet w-full min-w-[1400px] border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              <th className="w-10 text-center">#</th>
              {SHEET_HEADERS.map((h) => (
                <th key={h}>{h}</th>
              ))}
              <th className="text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {!isPending && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={SHEET_HEADERS.length + 2}
                  className="py-14 text-center text-muted-foreground"
                >
                  {hasFilters
                    ? "Nenhuma conversa encontrada com estes filtros."
                    : "Nenhuma conversa registrada ainda. Registre pelo botão acima ou envie pela API (POST /api/public/v1/conversas)."}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={row.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onDoubleClick={() => void open(row)}
                >
                  <td className="text-center text-xs text-muted-foreground">
                    {(page - 1) * pageSize + index + 1}
                  </td>
                  <td className="whitespace-nowrap">{formatDate(row.occurred_at)}</td>
                  <td className="max-w-52">
                    <span className="block truncate" title={leadName(row.lead_id)}>
                      {leadName(row.lead_id)}
                    </span>
                  </td>
                  <td className="max-w-40">
                    <span className="block truncate" title={row.agent_name}>
                      {row.agent_name}
                    </span>
                  </td>
                  <td>{row.channel || "—"}</td>
                  <td className="max-w-36">
                    <span className="block truncate" title={row.external_id ?? ""}>
                      {row.external_id || "—"}
                    </span>
                  </td>
                  <td className="min-w-64 max-w-96">
                    <span className="line-clamp-2" title={row.summary}>
                      {row.summary || "—"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">{row.initial_sentiment}</td>
                  <td className="whitespace-nowrap">{row.final_sentiment}</td>
                  <td className="min-w-48 max-w-72">
                    <span className="line-clamp-2" title={row.improvement_tips}>
                      {row.improvement_tips || "—"}
                    </span>
                  </td>
                  <td className="min-w-48 max-w-72">
                    <span className="line-clamp-2" title={row.resolution}>
                      {row.resolution || "—"}
                    </span>
                  </td>
                  <td>
                    <Badge variant={statusVariant(row.status)}>{row.status}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Ver conversa"
                      title="Ver conversa completa"
                      onClick={() => void open(row)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {access?.canEdit ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label="Editar conversa"
                        title="Editar"
                        onClick={() => void edit(row)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    ) : null}
                    {access?.canDelete ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={busy}
                        aria-label="Excluir conversa"
                        title="Excluir"
                        onClick={() => void destroy(row)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Select
          value={String(pageSize)}
          onValueChange={(v) => {
            setPageSize(Number(v));
            setPage(1);
          }}
        >
          <SelectTrigger className="h-8 w-36" aria-label="Linhas por página">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} por página
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">
          Página {page} de {Math.max(1, Math.ceil(total / pageSize))}
        </span>
        <Button
          variant="outline"
          size="icon"
          disabled={page <= 1}
          aria-label="Página anterior"
          onClick={() => setPage((p) => p - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={!data?.has_more}
          aria-label="Próxima página"
          onClick={() => setPage((p) => p + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Dialog
        open={!!viewing}
        onOpenChange={(value) => {
          if (!value) setViewing(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {viewing ? `Conversa com ${leadName(viewing.lead_id)}` : "Conversa"}
            </DialogTitle>
          </DialogHeader>
          {viewing ? (
            <div className="space-y-5">
              <dl className="grid gap-4 sm:grid-cols-3">
                {[
                  ["Data", formatDate(viewing.occurred_at)],
                  ["Agente", viewing.agent_name],
                  ["Canal", viewing.channel || "—"],
                  ["Status", viewing.status],
                  ["Sentimento inicial", viewing.initial_sentiment],
                  ["Sentimento final", viewing.final_sentiment],
                  ...(viewing.external_id ? [["Identificador externo", viewing.external_id]] : []),
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 break-words text-sm">{value}</dd>
                  </div>
                ))}
              </dl>
              {[
                ["Resumo", viewing.summary],
                ["Resolução", viewing.resolution],
                ["Dicas de melhoria", viewing.improvement_tips],
              ].map(([label, value]) => (
                <section key={label}>
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    {label}
                  </h3>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">{value || "—"}</p>
                </section>
              ))}
              <section>
                <h3 className="text-sm font-semibold text-muted-foreground">
                  Conversa completa
                </h3>
                <pre className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 p-3 font-sans text-sm">
                  {viewing.conversation}
                </pre>
              </section>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={formOpen}
        onOpenChange={(value) => {
          if (!busy) setFormOpen(value);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar conversa" : "Registrar conversa"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void submit(e)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Lead *</Label>
                <Select
                  value={draft.lead_id || "__none"}
                  onValueChange={(v) => set("lead_id", v === "__none" ? "" : v)}
                >
                  <SelectTrigger aria-label="Lead">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">—</SelectItem>
                    {base.leads.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {leadName(l.id)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-agent">Agente *</Label>
                <Input
                  id="conv-agent"
                  value={draft.agent_name}
                  onChange={(e) => set("agent_name", e.target.value)}
                  required
                  maxLength={120}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-date">Data e hora *</Label>
                <Input
                  id="conv-date"
                  type="datetime-local"
                  value={draft.occurred_at}
                  onChange={(e) => set("occurred_at", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-channel">Canal</Label>
                <Input
                  id="conv-channel"
                  value={draft.channel}
                  onChange={(e) => set("channel", e.target.value)}
                  maxLength={100}
                  placeholder="WhatsApp, site..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-initial">Sentimento inicial</Label>
                <Input
                  id="conv-initial"
                  value={draft.initial_sentiment}
                  onChange={(e) => set("initial_sentiment", e.target.value)}
                  required
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-final">Sentimento final</Label>
                <Input
                  id="conv-final"
                  value={draft.final_sentiment}
                  onChange={(e) => set("final_sentiment", e.target.value)}
                  required
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={draft.status} onValueChange={(v) => set("status", v as Status)}>
                  <SelectTrigger aria-label="Status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONVERSATION_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="conv-external">Identificador externo</Label>
                <Input
                  id="conv-external"
                  value={draft.external_id}
                  onChange={(e) => set("external_id", e.target.value)}
                  maxLength={200}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="conv-summary">Resumo</Label>
                <Textarea
                  id="conv-summary"
                  rows={3}
                  value={draft.summary}
                  onChange={(e) => set("summary", e.target.value)}
                  maxLength={5000}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="conv-resolution">Resolução</Label>
                <Textarea
                  id="conv-resolution"
                  rows={2}
                  value={draft.resolution}
                  onChange={(e) => set("resolution", e.target.value)}
                  maxLength={5000}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="conv-tips">Dicas de melhoria</Label>
                <Textarea
                  id="conv-tips"
                  rows={2}
                  value={draft.improvement_tips}
                  onChange={(e) => set("improvement_tips", e.target.value)}
                  maxLength={10000}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="conv-text">Conversa completa *</Label>
                <Textarea
                  id="conv-text"
                  rows={8}
                  value={draft.conversation}
                  onChange={(e) => set("conversation", e.target.value)}
                  required
                  maxLength={100000}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setFormOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
