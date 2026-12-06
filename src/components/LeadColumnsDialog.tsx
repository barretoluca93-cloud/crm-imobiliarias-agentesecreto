import { useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type CrmLeadColumn, type LeadColumnType } from "@/lib/crm-constants";

const TYPE_LABELS: Record<LeadColumnType, string> = {
  text: "Texto",
  number: "Número",
  date: "Data",
};

interface LeadColumnsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: readonly CrmLeadColumn[];
  onCreate: (input: { label: string; data_type: LeadColumnType }) => Promise<void>;
  onDelete: (col: CrmLeadColumn) => Promise<void>;
}

export function LeadColumnsDialog({ open, onOpenChange, columns, onCreate, onDelete }: LeadColumnsDialogProps) {
  const [label, setLabel] = useState("");
  const [dataType, setDataType] = useState<LeadColumnType>("text");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await onCreate({ label: trimmed, data_type: dataType });
      setLabel("");
      setDataType("text");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">Colunas da Planilha</DialogTitle>
          <DialogDescription>
            Adicione novas colunas de dados para os leads. Elas aparecem na tabela com edição rápida por célula e na API.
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
                </SelectContent>
              </Select>
            </div>
          </div>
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
                <div key={col.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{col.label}</span>
                      <Badge variant="outline" className="text-[10px] font-normal">
                        {TYPE_LABELS[col.data_type]}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">{col.column_key}</p>
                  </div>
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
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}