import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Pencil, ShieldCheck, Trash2, UserPlus, UsersRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { resolveSelectedWorkspace, usersQueryOptions } from "@/lib/crm-queries";
import { inviteCrmUserFn, removeCrmUserFn, updateCrmUserRoleFn } from "@/lib/users.functions";
import { type WorkspaceMemberRole } from "@/lib/workspace-access";

export const Route = createFileRoute("/_authenticated/usuarios")({
  head: () => ({
    meta: [
      { title: "Usuários e Permissões — CRM Digikasa" },
      { name: "description", content: "Cadastre proprietários, editores e leitores para cada empreendimento do CRM Digikasa." },
      { property: "og:title", content: "Usuários e Permissões — CRM Digikasa" },
      { property: "og:description", content: "Cadastre proprietários, editores e leitores para cada empreendimento do CRM Digikasa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const workspaceId = await resolveSelectedWorkspace(context.queryClient);
    if (workspaceId) await context.queryClient.ensureQueryData(usersQueryOptions(workspaceId));
  },
  component: UsersPage,
});

function UsersPage() {
  const queryClient = useQueryClient();
  const { userEmail } = Route.useRouteContext();
  const { workspaceId, workspace } = useWorkspace();
  const { data } = useSuspenseQuery(usersQueryOptions(workspaceId));
  const inviteUser = useServerFn(inviteCrmUserFn);
  const updateRole = useServerFn(updateCrmUserRoleFn);
  const removeUser = useServerFn(removeCrmUserFn);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceMemberRole>("editor");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refreshUsers() {
    await queryClient.invalidateQueries({ queryKey: ["crm", "users", workspaceId] });
  }

  async function handleInvite(event: FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setCreating(true);
    try {
      await inviteUser({ data: { workspaceId, email: email.trim(), role } });
      toast.success("Usuário cadastrado. Peça que ele crie a conta ou entre com este e-mail.");
      setEmail("");
      await refreshUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível cadastrar o usuário.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRoleChange(id: string, nextRole: WorkspaceMemberRole) {
    setBusyId(id);
    try {
      await updateRole({ data: { workspaceId, id, role: nextRole } });
      await refreshUsers();
      toast.success("Perfil de acesso atualizado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar o perfil.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(id: string, userEmail: string, status: string) {
    const message = status === "active"
      ? `Remover o acesso de ${userEmail} a este CRM?`
      : `Cancelar o convite para ${userEmail}?`;
    if (!window.confirm(message)) return;
    setBusyId(id);
    try {
      await removeUser({ data: { workspaceId, id } });
      await refreshUsers();
      toast.success(status === "active" ? "Acesso removido." : "Convite cancelado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover o usuário.");
    } finally {
      setBusyId(null);
    }
  }

  if (!data.access.isOwner) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Acesso restrito ao proprietário</CardTitle>
          <CardDescription>Somente o proprietário do CRM pode cadastrar, alterar ou remover usuários.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-bronze">Equipe & Permissões</p>
          <h1 className="font-serif text-3xl tracking-tight text-foreground">Usuários do CRM</h1>
          <p className="mt-1 text-sm text-muted-foreground">Equipe exclusiva de {workspace.name}, com acesso somente a este empreendimento.</p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
          <UsersRound className="h-3.5 w-3.5" />
          {data.users.length} {data.users.length === 1 ? "usuário convidado" : "usuários convidados"}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-brand-bronze" />
              Cadastrar usuário
            </CardTitle>
            <CardDescription>
              Informe o e-mail e o perfil. A pessoa deve criar uma conta ou entrar usando exatamente esse e-mail; o acesso será ativado automaticamente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => void handleInvite(event)} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="user-email">E-mail do usuário</Label>
                <Input
                  id="user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="corretor@imobiliaria.com.br"
                  autoComplete="off"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-role">Perfil de acesso</Label>
                <Select value={role} onValueChange={(value) => setRole(value as WorkspaceMemberRole)}>
                  <SelectTrigger id="user-role" aria-label="Perfil de acesso">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="owner">Proprietário</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                    <SelectItem value="viewer">Somente leitura</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={creating}>
                <UserPlus className="mr-1.5 h-4 w-4" />
                {creating ? "Cadastrando..." : "Cadastrar"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-brand-bronze" />
              Sua conta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
                <Mail className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium" title={userEmail}>{userEmail}</p>
                <p className="text-xs text-muted-foreground">Proprietário · acesso total</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-brand-bronze" /> Proprietário</div>
          <p className="mt-1.5 text-sm text-muted-foreground">Acesso total a este empreendimento, incluindo contas, usuários, dados, configurações e API.</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><Pencil className="h-4 w-4 text-brand-bronze" /> Editor</div>
          <p className="mt-1.5 text-sm text-muted-foreground">Lê, cadastra, edita e exclui leads, colunas, listas e informações do contexto.</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-brand-bronze" /> Somente leitura</div>
          <p className="mt-1.5 text-sm text-muted-foreground">Consulta o painel e todos os dados compartilhados, sem alterar ou excluir informações.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Usuários e convites</CardTitle>
          <CardDescription>Altere o perfil ou remova o acesso a qualquer momento. As mudanças valem imediatamente.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/50">
                  <TableHead>E-mail</TableHead>
                  <TableHead className="min-w-44">Perfil</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                      Nenhum usuário cadastrado. Use o formulário acima para compartilhar este CRM.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.email}</TableCell>
                      <TableCell>
                        <Select
                          value={user.role}
                          disabled={busyId === user.id}
                          onValueChange={(value) => void handleRoleChange(user.id, value as WorkspaceMemberRole)}
                        >
                          <SelectTrigger className="h-8" aria-label={`Perfil de ${user.email}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Somente leitura</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.status === "active" ? "default" : "secondary"}>
                          {user.status === "active" ? "Ativo" : "Convite pendente"}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {new Date(user.invited_at).toLocaleDateString("pt-BR")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busyId === user.id}
                          aria-label={`Remover ${user.email}`}
                          onClick={() => void handleRemove(user.id, user.email, user.status)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
