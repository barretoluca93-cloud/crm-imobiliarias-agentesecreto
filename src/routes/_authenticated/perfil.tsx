import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, UserCircle, X } from "lucide-react";
import { toast } from "sonner";
import { BrandingOnboarding } from "@/components/BrandingOnboarding";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accessQueryOptions, myProfileQueryOptions } from "@/lib/crm-queries";
import { saveMyProfileFn } from "@/lib/profile.functions";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => crmHead("Perfil e personalização", "Gerencie seu nome, foto e a identidade visual do CRM."),
  component: ProfilePage,
});

function ProfilePage() {
  const { userEmail } = Route.useRouteContext();
  const { workspace, workspaceId } = useWorkspace();
  const { data: access } = useQuery(accessQueryOptions(workspaceId));
  const { data: profile, isLoading } = useQuery(myProfileQueryOptions);
  const queryClient = useQueryClient();
  const save = useServerFn(saveMyProfileFn);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setAvatar(profile.avatar);
  }, [profile]);

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { toast.error("Use uma imagem PNG, JPG ou WEBP."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        canvas.getContext("2d")?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        setAvatar(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => toast.error("Não foi possível ler a imagem.");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await save({ data: { fullName, phone, avatar } });
      queryClient.setQueryData(myProfileQueryOptions.queryKey, saved);
      toast.success("Perfil atualizado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <header className="border-b border-border pb-5">
        <h1 className="text-3xl font-semibold">Perfil e personalização</h1>
        <p className="mt-2 text-sm text-muted-foreground">Seus dados pessoais e a identidade visual do CRM.</p>
      </header>

      <section aria-labelledby="profile-title" className="rounded-lg border border-border bg-card p-6">
        <h2 id="profile-title" className="text-lg font-semibold">Meu perfil</h2>
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border bg-muted">
              {avatar ? <img src={avatar} alt="Sua foto" className="h-full w-full object-cover" /> : <UserCircle aria-hidden="true" className="h-12 w-12 text-muted-foreground" />}
            </div>
            <label htmlFor="profile-photo" className="cursor-pointer rounded-md border px-3 py-1.5 text-xs hover:bg-muted">{avatar ? "Trocar foto" : "Enviar foto"}</label>
            <input id="profile-photo" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handlePhoto} />
            {avatar ? <Button type="button" variant="ghost" size="sm" onClick={() => setAvatar(null)}><X className="mr-1 h-3.5 w-3.5" />Remover</Button> : null}
          </div>
          <fieldset disabled={isLoading || busy} className="min-w-0 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Nome</Label>
              <Input id="profile-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} placeholder="Seu nome" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">Telefone</Label>
              <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} placeholder="(11) 99999-9999" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">E-mail de acesso</Label>
              <Input id="profile-email" value={userEmail} readOnly disabled />
            </div>
            <Button type="submit">{busy ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : null}Salvar perfil</Button>
          </fieldset>
        </form>
      </section>

      <section aria-labelledby="branding-title" className="rounded-lg border border-border bg-card p-6">
        <h2 id="branding-title" className="text-lg font-semibold">Personalização do CRM</h2>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">Nome da empresa, logo, fonte e cores de {workspace.name}.</p>
        <BrandingOnboarding key={workspace.id} workspace={workspace} embedded readOnly={!access?.isOwner} />
      </section>
    </div>
  );
}
