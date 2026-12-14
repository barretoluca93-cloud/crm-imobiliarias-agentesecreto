import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, BookOpen, Bot, Crown, Building2, CalendarDays, GitBranch, KeyRound, LayoutDashboard, LogOut, Menu, UserCircle, History, Plus, ShieldCheck, Trash2, UserCog, Users, Workflow } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { BrandingOnboarding } from "@/components/BrandingOnboarding";
import { brandCssVars, fontStack, loadBrandFont } from "@/lib/branding";
import { toast } from "sonner";
import { WorkspaceProvider, useWorkspace } from "@/components/WorkspaceProvider";
import { EmptyWorkspaceScreen } from "@/components/EmptyWorkspaceScreen";
import { WorkspacePropertiesDialog } from "@/components/WorkspacePropertiesDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { accessQueryOptions, myProfileQueryOptions, workspacesQueryOptions } from "@/lib/crm-queries";
import { workspaceRoleLabel } from "@/lib/workspace-access";
import { createWorkspaceFn, deleteWorkspaceFn, type CrmWorkspace } from "@/lib/workspaces.functions";
import { storeWorkspaceId } from "@/lib/workspace-selection";
import logoMark from "@/assets/digikasa-mark.png.asset.json";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
    return { userEmail: data.user.email ?? "" };
  },
  component: AuthenticatedLayout,
});

const NAV_ITEMS = [
  { to: "/crm" as const, label: "Painel", icon: LayoutDashboard },
  { to: "/leads" as const, label: "Leads", icon: Users },
  { to: "/funis" as const, label: "Funis", icon: GitBranch },
  { to: "/agenda" as const, label: "Atividades", icon: CalendarDays },
  { to: "/relatorios" as const, label: "Relatórios", icon: BarChart3 },
  { to: "/agente" as const, label: "Assistente", icon: Bot },
  { to: "/plano" as const, label: "Planos", icon: Crown },
  { to: "/contexto" as const, label: "Contexto & Guia", icon: BookOpen },
  { to: "/usuarios" as const, label: "Corretores\n", icon: UserCog, ownerOnly: true },
  { to: "/api-area" as const, label: "Área de API", icon: KeyRound, ownerOnly: true },
  { to: "/integracoes" as const, label: "Integrações", icon: Workflow, ownerOnly: true },
  { to: "/historico" as const, label: "Histórico", icon: History, ownerOnly: true },
  { to: "/privacidade" as const, label: "Privacidade & LGPD", icon: ShieldCheck, ownerOnly: true },
];

function AuthenticatedLayout() {
  const { data: workspaces } = useSuspenseQuery(workspacesQueryOptions);
  if (!workspaces.length) return <EmptyWorkspaceScreen />;
  return (
    <WorkspaceProvider workspaces={workspaces}>
      <AuthenticatedLayoutContent />
    </WorkspaceProvider>
  );
}

function AuthenticatedLayoutContent() {
  const { queryClient, userEmail } = Route.useRouteContext();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { workspaceId, workspace, workspaces, selectWorkspace } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CrmWorkspace | null>(null);
  const [confirmationName, setConfirmationName] = useState("");
  const [removing, setRemoving] = useState(false);
  const { data: access } = useQuery(accessQueryOptions(workspaceId));
  const { data: profile } = useQuery(myProfileQueryOptions);
  const createWorkspace = useServerFn(createWorkspaceFn);
  const deleteWorkspace = useServerFn(deleteWorkspaceFn);
  const visibleNavItems = NAV_ITEMS.filter((item) => !("ownerOnly" in item) || access?.isOwner);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  async function handleCreateWorkspace(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await createWorkspace({ data: { name: newName.trim(), copyBrandingFrom: workspace.id } });
      queryClient.setQueryData<CrmWorkspace[]>(["crm", "workspaces"], (current) => [...(current ?? []), created]);
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspaces"] });
      selectWorkspace(created.id);
      setNewName("");
      setCreateOpen(false);
      toast.success(`${created.name} criado com dados independentes.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o empreendimento.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRemoveWorkspace(event: FormEvent) {
    event.preventDefault();
    if (!removeTarget || confirmationName !== removeTarget.name || removing) return;
    setRemoving(true);
    try {
      await deleteWorkspace({ data: { workspaceId: removeTarget.id, confirmationName } });
      await queryClient.cancelQueries({ predicate: (query) => query.queryKey.includes(removeTarget.id) });
      queryClient.removeQueries({ predicate: (query) => query.queryKey.includes(removeTarget.id) });
      const remaining = workspaces.filter((item) => item.id !== removeTarget.id);
      storeWorkspaceId(remaining[0]?.id ?? "");
      setRemoveTarget(null);
      setMobileOpen(false);
      queryClient.setQueryData<CrmWorkspace[]>(["crm", "workspaces"], remaining);
      await navigate({ to: "/crm" });
      await queryClient.invalidateQueries({ queryKey: ["crm", "workspaces"] });
      toast.success("Empreendimento removido.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover o empreendimento.");
    } finally { setRemoving(false); }
  }

  useEffect(() => {
    const vars = brandCssVars(workspace.brand_primary, workspace.brand_accent);
    const root = document.documentElement;
    for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value);
    return () => { for (const key of Object.keys(vars)) root.style.removeProperty(key); };
  }, [workspace.brand_primary, workspace.brand_accent]);

  useEffect(() => {
    const stack = fontStack(workspace.brand_font);
    if (!stack) return;
    loadBrandFont(workspace.brand_font);
    const root = document.documentElement;
    root.style.setProperty("--font-sans", stack);
    root.style.setProperty("--font-serif", stack);
    document.body.style.fontFamily = stack;
    return () => { root.style.removeProperty("--font-sans"); root.style.removeProperty("--font-serif"); document.body.style.fontFamily = ""; };
  }, [workspace.brand_font]);

  useEffect(() => {
    const name = workspace.company_name?.trim();
    if (!name) return;
    const apply = () => {
      if (document.title.includes("CRM Digikasa")) document.title = document.title.replaceAll("CRM Digikasa", name);
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => { observer.disconnect(); document.title = document.title.replaceAll(name, "CRM Digikasa"); };
  }, [workspace.company_name]);

  useEffect(() => {
    if (!workspace.brand_logo) return;
    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    const previous = links.map((link) => link.href);
    const added = links.length ? null : document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" }));
    for (const link of added ? [added] : links) link.href = workspace.brand_logo;
    return () => { if (added) added.remove(); links.forEach((link, i) => { link.href = previous[i] ?? link.href; }); };
  }, [workspace.brand_logo]);

  const navContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 border-b border-sidebar-border px-4 py-4">
        <img src={workspace.brand_logo || logoMark.url} alt={workspace.company_name || "Digikasa"} className="h-9 w-9 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{workspace.company_name || "CRM Digikasa"}</p>
          <p className="truncate text-[11px] text-sidebar-foreground/70">{workspace.name}</p>
        </div>
      </div>

      <div className="border-b border-sidebar-border px-2.5 py-3">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/60">Empreendimento</span>
          <div className="flex items-center gap-1">
          {access?.isOwner ? (
            <Button variant="ghost" size="icon" className="h-6 w-6 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" aria-label="Remover empreendimento" title="Remover empreendimento" onClick={() => { setConfirmationName(""); setRemoveTarget(workspace); }}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            aria-label="Adicionar empreendimento"
            title="Adicionar empreendimento"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
          </div>
        </div>
        <Select value={workspaceId} onValueChange={selectWorkspace}>
          <SelectTrigger aria-label="Selecionar empreendimento" className="h-9 border-sidebar-border bg-sidebar text-xs text-sidebar-foreground">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workspaces.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          className="mt-2 w-full justify-start border-sidebar-border bg-sidebar text-xs text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={() => { setMobileOpen(false); setPropertiesOpen(true); }}
        >
          <Building2 className="mr-2 h-4 w-4" />
          Gerenciar imóveis
        </Button>
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Navegação principal">
        {visibleNavItems.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2 px-2">
          {profile?.avatar ? <img src={profile.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : null}
          <div className="min-w-0">
            {profile?.full_name ? <p className="truncate text-sm font-medium">{profile.full_name}</p> : null}
            <p className="truncate text-xs text-sidebar-foreground/70" title={userEmail}>{userEmail}</p>
          </div>
        </div>
        {access ? <p className="mt-1 px-2 text-[11px] font-medium text-sidebar-foreground">{workspaceRoleLabel(access.role)}</p> : null}
        <Link
          to="/perfil"
          onClick={() => setMobileOpen(false)}
          className={`mt-2 flex items-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${pathname === "/perfil" ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
        >
          <UserCircle className="mr-2 h-4 w-4" />
          Perfil e personalização
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleSignOut()}
          className="mt-1 w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  );

  if (access?.isOwner && !workspace.branding_completed) return <BrandingOnboarding workspace={workspace} />;

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-sidebar-border md:block">{navContent}</aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <img src={workspace.brand_logo || logoMark.url} alt={workspace.company_name || "Digikasa"} className="h-6 w-6 object-contain" />
            <span className="text-sm font-semibold">{workspace.company_name || "CRM Digikasa"}</span>
          </div>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Abrir menu"><Menu className="h-4 w-4" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">{navContent}</SheetContent>
          </Sheet>
        </header>
        <main className="min-w-0 flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>

      <Dialog open={removeTarget !== null} onOpenChange={(open) => { if (!open && !removing) setRemoveTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remover empreendimento</DialogTitle>
            <DialogDescription>
              A exclusão de <strong className="break-words">{removeTarget?.name}</strong> é permanente. Todos os leads, listas, colunas, contexto, vínculos de usuários e chaves de API desta conta serão apagados. Outros empreendimentos e os cadastros de login não serão afetados.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void handleRemoveWorkspace(event)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="remove-workspace-name" className="block break-words">Digite exatamente: {removeTarget?.name}</Label>
              <Input id="remove-workspace-name" value={confirmationName} onChange={(event) => setConfirmationName(event.target.value)} disabled={removing} autoComplete="off" required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={removing} onClick={() => setRemoveTarget(null)}>Cancelar</Button>
              <Button type="submit" variant="destructive" disabled={removing || confirmationName !== removeTarget?.name}><Trash2 className="mr-2 h-4 w-4" />{removing ? "Removendo..." : "Remover definitivamente"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <WorkspacePropertiesDialog open={propertiesOpen} onOpenChange={setPropertiesOpen} workspaceName={workspace.name} />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar empreendimento</DialogTitle>
            <DialogDescription>
              Crie uma nova conta do {workspace.company_name || "CRM Digikasa"}. Leads, listas, contexto, usuários e chaves de API serão independentes dos outros empreendimentos.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void handleCreateWorkspace(event)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="workspace-name">Nome do empreendimento</Label>
              <Input
                id="workspace-name"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Ex: Residencial Parque"
                minLength={2}
                maxLength={100}
                autoFocus
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={creating}>
                <Plus className="mr-1.5 h-4 w-4" />
                {creating ? "Criando..." : "Criar empreendimento"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
