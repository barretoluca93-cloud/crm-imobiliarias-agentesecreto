import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LogOut, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { createWorkspaceFn, type CrmWorkspace } from "@/lib/workspaces.functions";
import { storeWorkspaceId } from "@/lib/workspace-selection";
import logo from "@/assets/digikasa-mark.png.asset.json";

export function EmptyWorkspaceScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const createWorkspace = useServerFn(createWorkspaceFn);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const workspace = await createWorkspace({ data: { name } });
      storeWorkspaceId(workspace.id);
      queryClient.setQueryData<CrmWorkspace[]>(["crm", "workspaces"], [workspace]);
      await router.invalidate();
      toast.success("Empreendimento criado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o empreendimento.");
    } finally { setBusy(false); }
  }
  return (
    <main className="min-h-screen bg-background px-6 py-12 text-foreground">
      <div className="mx-auto max-w-md space-y-6">
        <img src={logo.url} alt="Agente Secreto" className="h-12 w-12" />
        <h1 className="text-2xl font-semibold">Nenhum empreendimento disponível</h1>
        <form onSubmit={(event) => void create(event)} className="space-y-4">
          <Label htmlFor="first-workspace-name">Nome do empreendimento</Label>
          <Input id="first-workspace-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required />
          <Button type="submit" disabled={busy}><Plus className="mr-2 h-4 w-4" />{busy ? "Criando..." : "Criar empreendimento"}</Button>
        </form>
        <Button variant="outline" onClick={async () => { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); await router.invalidate(); }}><LogOut className="mr-2 h-4 w-4" />Sair</Button>
      </div>
    </main>
  );
}