import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, Trash2, Download, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { getPropertyFilesFn, registerPropertyFileFn, removePropertyFileFn } from "@/lib/property-files.functions";
import { text, type RecordRow } from "@/lib/operations";
import { downloadPrivatePropertyFile } from "@/lib/private-property-files";

function PrivatePreview({ path, mime, name }: { path: string; mime: string; name: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let objectUrl = "";
    setUrl("");
    setFailed(false);
    if (!mime.startsWith("image/") && mime !== "video/mp4") return;
    void downloadPrivatePropertyFile(supabase, path).then((blob) => {
      if (disposed) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, mime]);
  if (url && mime.startsWith("image/")) return <img src={url} alt={name} className="aspect-[4/3] w-full bg-muted object-contain" />;
  if (url && mime === "video/mp4") return <video src={url} controls className="aspect-[4/3] w-full bg-muted" />;
  return <div className="flex h-24 items-center justify-center bg-muted">{failed ? <p role="alert" className="text-sm text-destructive">Arquivo indisponível.</p> : <FileText className="h-8 w-8 text-muted-foreground" />}</div>;
}
export function PropertyFilesDialog({ workspaceId, property, onClose, canEdit }: { workspaceId: string; property: RecordRow | null; onClose: () => void; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const register = useServerFn(registerPropertyFileFn), remove = useServerFn(removePropertyFileFn);
  const { data: files = [], isPending, error } = useQuery({ queryKey: ["crm", "files", workspaceId, property?.id], queryFn: () => property ? getPropertyFilesFn({ data: { workspaceId, propertyId: property.id } }) : [], enabled: !!property, staleTime: 120000 });
  async function download(path: string, name: string) {
    setBusy(true);
    try {
      const blob = await downloadPrivatePropertyFile(supabase, path);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível abrir o arquivo."); }
    finally { setBusy(false); }
  }
  async function upload(file: File) {
    if (!property) return;
    if (file.size > 50 * 1024 * 1024) { toast.error("O arquivo deve ter até 50 MB."); return; }
    const mime = file.type;
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp" && mime !== "video/mp4" && mime !== "application/pdf") { toast.error("Selecione JPG, PNG, WebP, MP4 ou PDF."); return; }
    setBusy(true);
    const path = `${workspaceId}/${property.id}/${crypto.randomUUID()}.${file.name.split(".").at(-1)?.replace(/[^a-z0-9]/gi, "") ?? "bin"}`;
    try {
      const { error: uploadError } = await supabase.storage.from("crm-property-files").upload(path, file, { contentType: mime, upsert: false });
      if (uploadError) throw uploadError;
      try { await register({ data: { workspaceId, propertyId: property.id, name: file.name, path, mime, size: file.size } }); }
      catch (err) { await supabase.storage.from("crm-property-files").remove([path]); throw err; }
      await queryClient.invalidateQueries({ queryKey: ["crm", "files", workspaceId, property.id] });
      toast.success("Arquivo adicionado.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Não foi possível enviar o arquivo."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return <Dialog open={!!property} onOpenChange={(open) => { if (!open && !busy) onClose(); }}><DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{property ? `${text(property, "code")} — ${text(property, "title")}` : "Arquivos"}</DialogTitle><DialogDescription>Fotos, vídeos e documentos privados do imóvel.</DialogDescription></DialogHeader>
    {canEdit ? <div><input ref={input} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); }} /><Button disabled={busy} onClick={() => input.current?.click()}><Upload className="mr-2 h-4 w-4" />{busy ? "Enviando..." : "Adicionar arquivo"}</Button></div> : null}
    {error ? <p role="alert" className="text-destructive">{error.message}</p> : null}
    {isPending ? <p className="text-muted-foreground">Carregando arquivos...</p> : files.length === 0 ? <p className="py-8 text-center text-muted-foreground">Nenhum arquivo cadastrado.</p> : <div className="grid gap-4 sm:grid-cols-2">{files.map((file) => <article key={file.id} className="overflow-hidden rounded-lg border border-border">
      <PrivatePreview path={file.storage_path} mime={file.mime_type} name={file.name} />
      <div className="flex items-center gap-2 p-3"><p className="min-w-0 flex-1 truncate text-sm" title={file.name}>{file.name}</p><Button variant="ghost" size="icon" disabled={busy} aria-label={`Baixar ${file.name}`} title="Baixar arquivo" onClick={() => void download(file.storage_path, file.name)}><Download className="h-4 w-4" /></Button>{canEdit ? <Button variant="ghost" size="icon" disabled={busy} aria-label={`Remover ${file.name}`} title="Remover arquivo" onClick={async () => { if (!property || !confirm(`Remover ${file.name}?`)) return; setBusy(true); try { await remove({ data: { workspaceId, propertyId: property.id, id: file.id } }); await queryClient.invalidateQueries({ queryKey: ["crm", "files", workspaceId, property.id] }); } catch (err) { toast.error(err instanceof Error ? err.message : "Erro ao remover."); } finally { setBusy(false); } }}><Trash2 className="h-4 w-4" /></Button> : null}</div>
    </article>)}</div>}
  </DialogContent></Dialog>;
}