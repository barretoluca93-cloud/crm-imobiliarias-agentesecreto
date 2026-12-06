import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { BookOpen, Building2, KeyRound, LayoutDashboard, ListChecks, LogOut, Menu, UserCog, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { accessQueryOptions } from "@/lib/crm-queries";
import { workspaceRoleLabel } from "@/lib/workspace-access";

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
  { to: "/listas" as const, label: "Listas", icon: ListChecks },
  { to: "/contexto" as const, label: "Contexto & Guia", icon: BookOpen },
  { to: "/usuarios" as const, label: "Usuários", icon: UserCog, ownerOnly: true },
  { to: "/api-area" as const, label: "Área de API", icon: KeyRound, ownerOnly: true },
];

function AuthenticatedLayout() {
  const { queryClient, userEmail } = Route.useRouteContext();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: access } = useQuery(accessQueryOptions);
  const visibleNavItems = NAV_ITEMS.filter((item) => !("ownerOnly" in item) || access?.isOwner);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  const navContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 border-b border-sidebar-border px-4 py-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <Building2 className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">CRM Digikasa</p>
          <p className="truncate text-[11px] text-sidebar-foreground/70">Viva esse horizonte</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-2.5 py-4" aria-label="Navegação principal">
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
        <p className="truncate px-2 text-xs text-sidebar-foreground/70" title={userEmail}>
          {userEmail}
        </p>
        {access ? <p className="mt-1 px-2 text-[11px] font-medium text-sidebar-foreground">{workspaceRoleLabel(access.role)}</p> : null}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleSignOut()}
          className="mt-2 w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border md:block">{navContent}</aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold">SkyTower Jacaré CRM</span>
          </div>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Abrir menu">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              {navContent}
            </SheetContent>
          </Sheet>
        </header>
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
