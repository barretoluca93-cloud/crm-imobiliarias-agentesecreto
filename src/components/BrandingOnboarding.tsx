import { useEffect, useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Palette, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BRAND_FONTS, LOGO_MAX_LENGTH, brandCssVars, fontStack, loadBrandFont, type BrandFont } from "@/lib/branding";
import { saveWorkspaceBrandingFn, type CrmWorkspace } from "@/lib/workspaces.functions";

const SUGGESTIONS = [
  { primary: "#0b3d91", accent: "#f5a623" },
  { primary: "#1f6f4a", accent: "#c9a227" },
  { primary: "#8a1538", accent: "#e8b4b8" },
  { primary: "#111827", accent: "#d4af37" },
];

export function BrandingOnboarding({ workspace, embedded = false, readOnly = false }: { workspace: CrmWorkspace; embedded?: boolean; readOnly?: boolean }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveWorkspaceBrandingFn);
  const [companyName, setCompanyName] = useState(workspace.company_name ?? "");
  const [primary, setPrimary] = useState(workspace.brand_primary ?? "#0b3d91");
  const [accent, setAccent] = useState(workspace.brand_accent ?? "#f5a623");
  const [logo, setLogo] = useState<string | null>(workspace.brand_logo ?? null);
  const [font, setFont] = useState<BrandFont>((workspace.brand_font as BrandFont | null) ?? "Montserrat");
  const [busy, setBusy] = useState(false);

  useEffect(() => { for (const f of BRAND_FONTS) loadBrandFont(f); }, []);

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { toast.error("Use uma imagem PNG, JPG ou WEBP."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 256 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL("image/png");
        if (url.length > LOGO_MAX_LENGTH) { toast.error("Logo muito grande. Tente uma imagem menor."); return; }
        setLogo(url);
      };
      img.onerror = () => toast.error("Não foi possível ler a imagem.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (companyName.trim().length < 2) { toast.error("Informe o nome da empresa."); return; }
    setBusy(true);
    try {
      const updated = await save({ data: { workspaceId: workspace.id, companyName: companyName.trim(), primary, accent, logo, font } });
      queryClient.setQueryData<CrmWorkspace[]>(["crm", "workspaces"], (current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)));
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspaces"] });
      toast.success(embedded ? "Personalização salva." : "CRM personalizado com a identidade da sua empresa.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }

  return (
    <main className={embedded ? "" : "flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10"}>
      <div className={embedded ? "grid w-full gap-8 lg:grid-cols-2" : "grid w-full max-w-4xl gap-8 rounded-2xl border bg-card p-6 sm:p-10 lg:grid-cols-2"}>
        <form onSubmit={(e) => void handleSubmit(e)} className="min-w-0 space-y-6">
          <fieldset disabled={readOnly || busy} className="min-w-0 space-y-6 disabled:opacity-90">
          {embedded ? null : <div>
            <Palette aria-hidden="true" className="mb-4 h-7 w-7" style={{ color: primary }} />
            <h1 className="text-2xl font-semibold">Personalize seu CRM</h1>
            <p className="mt-2 text-sm text-muted-foreground">Informe o nome, o logo, a fonte e as cores da sua marca. O CRM será ajustado automaticamente.</p>
          </div>}
          <div className="space-y-2">
            <Label htmlFor="company-name">Nome da empresa</Label>
            <Input id="company-name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex.: Imobiliária Horizonte" maxLength={100} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="brand-logo">Logo da empresa</Label>
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                {logo ? <img src={logo} alt="Logo enviado" className="h-full w-full object-contain" /> : <ImagePlus aria-hidden="true" className="h-5 w-5 text-muted-foreground" />}
              </div>
              <label htmlFor="brand-logo" className="cursor-pointer rounded-md border px-3 py-2 text-sm hover:bg-muted">{logo ? "Trocar logo" : "Enviar logo"}</label>
              <input id="brand-logo" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleLogo} />
              {logo ? <Button type="button" variant="ghost" size="icon" aria-label="Remover logo" onClick={() => setLogo(null)}><X className="h-4 w-4" /></Button> : null}
            </div>
            <p className="text-xs text-muted-foreground">PNG, JPG ou WEBP. Opcional.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="brand-font">Fonte dos textos</Label>
            <select id="brand-font" value={font} onChange={(e) => setFont(e.target.value as BrandFont)} className="h-10 w-full rounded-md border bg-background px-3 text-sm" style={{ fontFamily: fontStack(font) ?? undefined }}>
              {BRAND_FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: fontStack(f) ?? undefined }}>{f}</option>)}
            </select>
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
          </fieldset>
          {readOnly ? <p className="text-sm text-muted-foreground">Somente o proprietário pode alterar a personalização do CRM.</p> : <Button type="submit" className="w-full" disabled={busy} style={brandCssVars(primary, accent) as CSSProperties}>
            {busy ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : null}{embedded ? "Salvar personalização" : "Concluir e entrar no CRM"}
          </Button>}
        </form>
        <div aria-hidden="true" className="min-w-0 overflow-hidden rounded-xl border" style={{ ...(brandCssVars(primary, accent) as CSSProperties), fontFamily: fontStack(font) ?? undefined }}>
          <div className="flex h-full min-h-72">
            <div className="w-28 shrink-0 space-y-2 bg-sidebar p-3">
              {logo ? <img src={logo} alt="" className="h-8 w-8 object-contain" /> : null}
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
