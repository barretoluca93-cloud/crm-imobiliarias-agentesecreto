import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { auditOptions } from "@/lib/operations-queries";
import type { Json } from "@/integrations/supabase/types";
import { DEFINITIONS, TABLES, resourceSchema } from "@/lib/operations";
export function AuditDialog({ workspaceId, recordId, onClose }: { workspaceId: string; recordId: string | null; onClose: () => void }) {
  const { data, error, isPending } = useQuery({ ...auditOptions(workspaceId, recordId ?? undefined), enabled: !!recordId });
  function display(value: Json | undefined) { if (value === null || value === undefined) return "—"; return typeof value === "object" ? JSON.stringify(value) : String(value); }
  return <Dialog open={!!recordId} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>Histórico de alterações</DialogTitle></DialogHeader>
    {error ? <p role="alert">{error.message}</p> : isPending ? <p>Carregando histórico...</p> : data?.rows.length === 0 ? <p className="text-muted-foreground">Sem alterações registradas desde a ativação do histórico.</p> : data?.rows.map((event) => {
      const before = event['before_data'] && typeof event['before_data'] === 'object' && !Array.isArray(event['before_data']) ? event['before_data'] : {};
      const after = event['after_data'] && typeof event['after_data'] === 'object' && !Array.isArray(event['after_data']) ? event['after_data'] : {};
      const resource = resourceSchema.options.find((key) => TABLES[key] === event['entity']);
      const labels: Record<string, string> = Object.fromEntries((resource ? DEFINITIONS[resource].fields : []).map((field) => [field.key, field.label]));
      const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => !['id','workspace_id','owner_id','updated_at','created_at'].includes(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
      return <section key={event.id} className="border-b border-border py-4"><p className="text-sm font-medium">{new Date(String(event['created_at'])).toLocaleString('pt-BR')} · {event['operation'] === 'INSERT' ? 'Cadastro' : event['operation'] === 'DELETE' ? 'Exclusão' : 'Alteração'}</p><p className="mb-2 break-all text-xs text-muted-foreground">{event['actor_user_id'] ? `Usuário: ${event['actor_user_id']}` : 'API / automação'}</p><dl className="space-y-2">{keys.map((key) => <div key={key} className="grid gap-1 text-xs sm:grid-cols-3"><dt className="font-medium">{labels[key] ?? key.replaceAll('_', ' ')}</dt><dd className="break-words text-muted-foreground">{display(before[key])}</dd><dd className="break-words">{display(after[key])}</dd></div>)}</dl></section>;
    })}
  </DialogContent></Dialog>;
}