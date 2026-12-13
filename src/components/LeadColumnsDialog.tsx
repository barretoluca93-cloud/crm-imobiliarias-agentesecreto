import { LeadListsPanel } from "@/components/LeadListsPanel";
import { useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { selectionOptionsSchema } from "@/lib/crm-schemas";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type CrmLeadColumn, type LeadColumnType } from "@/lib/crm-constants";

const TYPE_LABELS: Record<LeadColumnType, string> = {
  text: "Texto",
  number: "Número",
  date: "Data",
  select: "Caixa de seleção",
};

interface LeadColumnsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: readonly CrmLeadColumn[];
  onCreate: (input: { label: string; data_type: LeadColumnType; selection_options?: string[] }) => Promise<void>;
  onUpdateOptions: (col: CrmLeadColumn, options: string[]) => Promise<void>;
  onDelete: (col: CrmLeadColumn) => Promise<void>;
}

export function LeadColumnsDialog({ open, onOpenChange, columns, onCreate, onUpdateOptions, onDelete }: LeadColumnsDialogProps) {
  const [label, setLabel] = useState("");
  const [dataType, setDataType] = useState<LeadColumnType>("text");
  const [showDefaults, setShowDefaults] = useState(false);
  const [optionsText, setOptionsText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    const options = dataType === "select" ? optionsText.split("\n").map((v) => v.trim()).filter(Boolean) : [];
    const parsed = selectionOptionsSchema.safeParse(options);
    if (!parsed.success || (dataType === "select" && !options.length)) {
      toast.error("Adicione opções únicas, uma por linha (até 100 opções de 140 caracteres).");
      return;
    }
    setSubmitting(true);
    try {
      await onCreate({ label: trimmed, data_type: dataType, selection_options: options });
      setOptionsText("");
      setLabel("");
      setDataType("text");
    } catch { /* The caller displays the error and drafts remain available. */ } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">Colunas da Planilha</DialogTitle>
          <DialogDescription>
            Crie colunas de texto, número, data ou caixa de seleção. Defina as opções de seleção aqui, sem precisar de Listas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 rounded-md border border-border bg-secondary/30 p-3.5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="col-label">Nome da coluna</Label>
              <Input
                id="col-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex: Profissão, Andar desejado, CPF..."
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="col-type">Tipo</Label>
              <Select value={dataType} onValueChange={(v) => setDataType(v as LeadColumnType)}>
                <SelectTrigger id="col-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Texto</SelectItem>
                  <SelectItem value="number">Número</SelectItem>
                  <SelectItem value="date">Data</SelectItem>
                  <SelectItem value="select">Caixa de seleção</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {dataType === "select" ? <div className="space-y-1.5">
            <Label htmlFor="col-options">Opções da coluna</Label>
            <Textarea id="col-options" rows={4} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} placeholder={"Uma opção por linha\nEx: Apartamento\nCasa\nTerreno"} required />
            <p className="text-xs text-muted-foreground">Uma escolha por lead. Você pode editar estas opções depois.</p>
          </div> : null}
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
            Adicionar coluna
          </Button>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Colunas personalizadas ({columns.length})
          </p>
          <div className="max-h-60 divide-y divide-border overflow-y-auto rounded-md border border-border">
            {columns.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                Nenhuma coluna extra criada ainda.
              </p>
            ) : (
              columns.map((col) => (
                <div key={col.id} className="space-y-2 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{col.label}</span>
                      <Badge variant="outline" className="text-[10px] font-normal">
                        {TYPE_LABELS[col.data_type]}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">{col.column_key}</p>
                  </div>
                  {col.data_type === "select" ? <Button type="button" size="sm" variant="outline" onClick={() => { setEditing(col.id); setEditText((col.selection_options ?? []).join("\n")); }}>Editar opções</Button> : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover coluna ${col.label}`}
                    onClick={() => void onDelete(col)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                  </div>
                  {col.data_type === "select" ? <p className="text-xs text-muted-foreground">{(col.selection_options ?? []).join(" · ")}</p> : null}
                  {editing === col.id ? <div className="space-y-2">
                    <Textarea aria-label={`Opções de ${col.label}`} value={editText} onChange={(e) => setEditText(e.target.value)} rows={4} />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" disabled={submitting} onClick={async () => {
                        const options = editText.split("\n").map((v) => v.trim()).filter(Boolean);
                        if (!selectionOptionsSchema.safeParse(options).success || !options.length) { toast.error("Informe opções únicas, uma por linha."); return; }
                        setSubmitting(true);
                        try { await onUpdateOptions(col, options); setEditing(null); } catch { /* The caller displays the error. */ } finally { setSubmitting(false); }
                      }}>Salvar opções</Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Opções já usadas por leads não podem ser removidas.</p>
                  </div> : null}
                </div>
              ))
            )}
          </div>
        </div>
        <div className="border-t border-border pt-3">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowDefaults((v) => !v)}>{showDefaults ? "Ocultar campos padrão" : "Opções dos campos padrão"}</Button>
          {showDefaults ? <div className="mt-4"><LeadListsPanel embedded /></div> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}