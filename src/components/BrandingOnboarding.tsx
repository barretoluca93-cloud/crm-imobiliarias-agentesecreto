import { useState, type CSSProperties, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Palette } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brandCssVars } from "@/lib/branding";
import { saveWorkspaceBrandingFn, type CrmWorkspace } from "@/lib/workspaces.functions";

const SUGGESTIONS = [
  { primary: "#0b3d91", accent: "#f5a623" },
  { primary: "#1f6f4a", accent: "#c9a227" },
  { primary: "#8a1538", accent: "#e8b4b8" },
  { primary: "#111827", accent: "#d4af37" },
];

export function BrandingOnboarding({ workspace }: { workspace: CrmWorkspace }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveWorkspaceBrandingFn);
  const [companyName, setCompanyName] = useState(workspace.company_name ?? "");
  const [primary, setPrimary] = useState(workspace.brand_primary ?? "#0b3d91");
  const [accent, setAccent] = useState(workspace.brand_accent ?? "#f5a623");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (companyName.trim().length < 2) { toast.error("Informe o nome da empresa."); return; }
    setBusy(true);
    try {
      const updated = await save({ data: { workspaceId: workspace.id, companyName: companyName.trim(), primary, accent } });
      queryClient.setQueryData<CrmWorkspace[]>(["crm", "workspaces"], (current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)));
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspaces"] });
      toast.success("CRM personalizado com as cores da sua empresa.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="grid w-full max-w-4xl gap-8 rounded-2xl border bg-card p-6 sm:p-10 lg:grid-cols-2">
        <form onSubmit={(e) => void handleSubmit(e)} className="min-w-0 space-y-6">
          <div>
            <Palette aria-hidden="true" className="mb-4 h-7 w-7" style={{ color: primary }} />
            <h1 className="text-2xl font-semibold">Personalize seu CRM</h1>
            <p className="mt-2 text-sm text-muted-foreground">Informe o nome da empresa e as cores da sua marca. O CRM será ajustado automaticamente.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="company-name">Nome da empresa</Label>
            <Input id="company-name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex.: Imobiliária Horizonte" maxLength={100} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <ColorField id="brand-primary" label="Cor principal" value={primary} onChange={setPrimary} />
            <ColorField id="brand-accent" label="Cor de destaque" value={accent} onChange={setAccent} />
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Sugestões</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s.primary} type="button" aria-label={`Usar ${s.primary} e ${s.accent}`} onClick={() => { setPrimary(s.primary); setAccent(s.accent); }} className="flex overflow-hidden rounded-full border">
                  <span className="h-7 w-7" style={{ background: s.primary }} /><span className="h-7 w-7" style={{ background: s.accent }} />
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={busy} style={brandCssVars(primary, accent) as CSSProperties}>
            {busy ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : null}Concluir e entrar no CRM
          </Button>
        </form>
        <div aria-hidden="true" className="min-w-0 overflow-hidden rounded-xl border" style={brandCssVars(primary, accent) as CSSProperties}>
          <div className="flex h-full min-h-72">
            <div className="w-28 shrink-0 space-y-2 bg-sidebar p-3">
              <p className="truncate text-xs font-semibold text-sidebar-foreground">{companyName || "Sua empresa"}</p>
              <div className="rounded-md bg-sidebar-primary px-2 py-1 text-[10px] text-sidebar-primary-foreground">Painel</div>
              <div className="px-2 text-[10px] text-sidebar-foreground/70">Leads</div>
              <div className="px-2 text-[10px] text-sidebar-foreground/70">Funis</div>
            </div>
            <div className="flex-1 space-y-3 p-4">
              <p className="text-sm font-semibold">Prévia</p>
              <div className="rounded-md bg-accent p-3 text-xs text-accent-foreground">Novo lead recebido</div>
              <div className="inline-flex rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground">Novo lead</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded border bg-transparent" />
        <span className="truncate font-mono text-xs uppercase text-muted-foreground">{value}</span>
      </div>
    </div>
  );
}
