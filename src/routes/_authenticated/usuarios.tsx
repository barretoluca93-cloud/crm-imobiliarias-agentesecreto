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
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { brokerInputSchema, emptyBrokerInput, type BrokerInput } from "@/lib/broker";
import { resolveSelectedWorkspace, usersQueryOptions, workspacesQueryOptions } from "@/lib/crm-queries";
import { setDistributionFn } from "@/lib/operations.functions";
import { inviteCrmUserFn, removeCrmUserFn, updateCrmUserBrokerFn, updateCrmUserRoleFn } from "@/lib/users.functions";
import { type WorkspaceMemberRole } from "@/lib/workspace-access";

export const Route = createFileRoute("/_authenticated/usuarios")({
  head: () => ({
    meta: [
      { title: "Usuários, Corretores e Permissões — Agente Secreto CRM" },
      { name: "description", content: "Cadastre usuários, identifique corretores e gerencie permissões e distribuição em cada empreendimento." },
      { property: "og:title", content: "Usuários, Corretores e Permissões — Agente Secreto CRM" },
      { property: "og:description", content: "Cadastre usuários, identifique corretores e gerencie permissões e distribuição em cada empreendimento." },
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

function BrokerFields({ value, onChange, prefix }: { value: BrokerInput; onChange: (value: BrokerInput) => void; prefix: string }) {
  return (
    <div className="grid gap-4 rounded-lg border border-border bg-secondary/30 p-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${prefix}-name`}>Nome do corretor *</Label>
        <Input id={`${prefix}-name`} value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} maxLength={200} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-phone`}>Telefone</Label>
        <Input id={`${prefix}-phone`} value={value.phone} onChange={(event) => onChange({ ...value, phone: event.target.value })} type="tel" inputMode="numeric" maxLength={60} placeholder="11987654321" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-creci`}>CRECI</Label>
        <Input id={`${prefix}-creci`} value={value.creci} onChange={(event) => onChange({ ...value, creci: event.target.value })} maxLength={60} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-job-title`}>Cargo comercial</Label>
        <Select value={value.job_title} onValueChange={(jobTitle) => onChange({ ...value, job_title: jobTitle as BrokerInput["job_title"] })}>
          <SelectTrigger id={`${prefix}-job-title`} aria-label="Cargo comercial"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="Corretor">Corretor</SelectItem><SelectItem value="Gestor">Gestor</SelectItem></SelectContent>
        </Select>
      </div>
      <div className="flex items-end gap-2 pb-2">
        <Checkbox id={`${prefix}-active`} checked={value.active} onCheckedChange={(checked) => onChange({ ...value, active: checked === true, auto_assign: checked === true ? value.auto_assign : false })} />
        <Label htmlFor={`${prefix}-active`}>Cadastro comercial ativo</Label>
      </div>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Checkbox id={`${prefix}-auto-assign`} checked={value.auto_assign} disabled={!value.active} onCheckedChange={(checked) => onChange({ ...value, auto_assign: checked === true })} />
        <Label htmlFor={`${prefix}-auto-assign`}>Participa da distribuição automática de novos leads</Label>
      </div>
    </div>
  );
}

function checkBroker(broker: BrokerInput) {
  const result = brokerInputSchema.safeParse(broker);
  if (!result.success) toast.error(result.error.issues[0]?.message ?? "Confira os dados do corretor.");
  return result.success;
}

function UsersPage() {
  const queryClient = useQueryClient();
  const { userEmail } = Route.useRouteContext();
  const { workspaceId, workspace } = useWorkspace();
  const { data } = useSuspenseQuery(usersQueryOptions(workspaceId));
  const inviteUser = useServerFn(inviteCrmUserFn);
  const updateRole = useServerFn(updateCrmUserRoleFn);
  const updateBroker = useServerFn(updateCrmUserBrokerFn);
  const removeUser = useServerFn(removeCrmUserFn);
  const setDistribution = useServerFn(setDistributionFn);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceMemberRole>("editor");
  const [isBroker, setIsBroker] = useState(false);
  const [newBroker, setNewBroker] = useState<BrokerInput>(emptyBrokerInput);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [distributionBusy, setDistributionBusy] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingBroker, setEditingBroker] = useState<BrokerInput | null>(null);
  const [savingBroker, setSavingBroker] = useState(false);
  const editingUser = data.users.find((user) => user.id === editingUserId);

  async function refreshUsers() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["crm", "users", workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ["crm", "lookups", workspaceId] }),
      queryClient.invalidateQueries({ queryKey: ["crm", "workspace", workspaceId] }),
    ]);
  }

  async function handleInvite(event: FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    if (isBroker && !checkBroker(newBroker)) return;
    setCreating(true);
    try {
      await inviteUser({ data: { workspaceId, email: email.trim(), role, broker: isBroker ? newBroker : null } });
      toast.success(isBroker ? "Usuário e cadastro de corretor salvos." : "Usuário cadastrado. Peça que ele crie a conta ou entre com este e-mail.");
      setEmail("");
      setIsBroker(false);
      setNewBroker(emptyBrokerInput());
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

  async function handleSaveBroker(event: FormEvent) {
    event.preventDefault();
    if (!editingUserId) return;
    if (editingBroker && !checkBroker(editingBroker)) return;
    setSavingBroker(true);
    try {
      await updateBroker({ data: { workspaceId, id: editingUserId, broker: editingBroker } });
      await refreshUsers();
      setEditingUserId(null);
      setEditingBroker(null);
      toast.success(editingBroker ? "Dados do corretor salvos." : "Identificação de corretor desativada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar os dados comerciais.");
    } finally {
      setSavingBroker(false);
    }
  }

  async function handleRemove(id: string, memberEmail: string, status: string) {
    const message = status === "active" ? `Remover o acesso de ${memberEmail} a este CRM? O corretor associado também sairá do rodízio.` : `Cancelar o convite para ${memberEmail}?`;
    if (!window.confirm(message)) return;
    setBusyId(id);
    try {
      await removeUser({ data: { workspaceId, id } });
      await refreshUsers();
      toast.success(status === "active" ? "Acesso removido e distribuição comercial desativada." : "Convite cancelado e corretor associado desativado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover o usuário.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDistribution(enabled: boolean) {
    setDistributionBusy(true);
    try {
      await setDistribution({ data: { workspaceId, enabled } });
      await queryClient.invalidateQueries({ queryKey: workspacesQueryOptions.queryKey });
      toast.success(enabled ? "Distribuição automática ativada." : "Distribuição automática desativada.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar a distribuição.");
    } finally {
      setDistributionBusy(false);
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="crm-kicker">Equipe & Permissões</p>
          <h1 className="text-3xl font-semibold text-foreground">Usuários do CRM</h1>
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
            <CardTitle className="flex items-center gap-2 text-base"><UserPlus className="h-4 w-4 text-brand-bronze" />Cadastrar usuário</CardTitle>
            <CardDescription>Informe o e-mail e o perfil. Se essa pessoa trabalha nas vendas, marque a opção de corretor e complete seus dados comerciais.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => void handleInvite(event)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="user-email">E-mail do usuário</Label>
                  <Input id="user-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="corretor@imobiliaria.com.br" autoComplete="off" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="user-role">Perfil de acesso</Label>
                  <Select value={role} onValueChange={(value) => setRole(value as WorkspaceMemberRole)}>
                    <SelectTrigger id="user-role" aria-label="Perfil de acesso"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="owner">Proprietário</SelectItem><SelectItem value="editor">Editor</SelectItem><SelectItem value="viewer">Somente leitura</SelectItem></SelectContent>
                  </Select>
                </div>
                <Button type="submit" disabled={creating}><UserPlus className="mr-1.5 h-4 w-4" />{creating ? "Cadastrando..." : "Cadastrar"}</Button>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="new-user-is-broker" checked={isBroker} onCheckedChange={(checked) => setIsBroker(checked === true)} />
                <Label htmlFor="new-user-is-broker">Este usuário também é corretor</Label>
              </div>
              {isBroker ? <BrokerFields value={newBroker} onChange={setNewBroker} prefix="new-broker" /> : null}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-brand-bronze" />Sua conta</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground"><Mail className="h-4 w-4" /></div>
              <div className="min-w-0"><p className="truncate text-sm font-medium" title={userEmail}>{userEmail}</p><p className="text-xs text-muted-foreground">Proprietário · acesso total</p></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div><p className="text-sm font-semibold">Distribuição automática de novos leads</p><p className="mt-1 text-sm text-muted-foreground">Distribui entre corretores ativos que participam do rodízio.</p></div>
          <Switch aria-label="Distribuição automática de novos leads" checked={workspace.distribution_enabled} disabled={distributionBusy} onCheckedChange={(enabled) => void handleDistribution(enabled)} />
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-brand-bronze" /> Proprietário</div><p className="mt-1.5 text-sm text-muted-foreground">Acesso total a este empreendimento, incluindo contas, usuários, dados, configurações e API.</p></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm font-semibold"><Pencil className="h-4 w-4 text-brand-bronze" /> Editor</div><p className="mt-1.5 text-sm text-muted-foreground">Lê, cadastra, edita e exclui leads, colunas, listas e informações do contexto.</p></div>
        <div className="rounded-lg border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-brand-bronze" /> Somente leitura</div><p className="mt-1.5 text-sm text-muted-foreground">Consulta o painel e todos os dados compartilhados, sem alterar ou excluir informações.</p></div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Usuários e convites</CardTitle><CardDescription>Altere o perfil, edite os dados comerciais ou remova o acesso. As mudanças valem imediatamente.</CardDescription></CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader><TableRow className="bg-secondary/50"><TableHead>E-mail</TableHead><TableHead className="min-w-44">Perfil</TableHead><TableHead>Corretor</TableHead><TableHead>Status</TableHead><TableHead>Cadastro</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.users.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">Nenhum usuário cadastrado. Use o formulário acima para compartilhar este CRM.</TableCell></TableRow>
                ) : data.users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.email}{user.broker ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{user.broker.name}{user.broker.creci ? ` · ${user.broker.creci}` : ""}</span> : null}</TableCell>
                    <TableCell>
                      <Select value={user.role} disabled={busyId === user.id} onValueChange={(value) => void handleRoleChange(user.id, value as WorkspaceMemberRole)}>
                        <SelectTrigger className="h-8" aria-label={`Perfil de ${user.email}`}><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="owner">Proprietário</SelectItem><SelectItem value="editor">Editor</SelectItem><SelectItem value="viewer">Somente leitura</SelectItem></SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>{user.broker ? <Badge variant={user.broker.active ? "default" : "secondary"}>{user.broker.active ? "Ativo" : "Inativo"}</Badge> : <span className="text-sm text-muted-foreground">Não</span>}</TableCell>
                    <TableCell><Badge variant={user.status === "active" ? "default" : "secondary"}>{user.status === "active" ? "Ativo" : "Convite pendente"}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{new Date(user.invited_at).toLocaleDateString("pt-BR")}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" disabled={busyId === user.id} aria-label={`Editar corretor ${user.email}`} title="Editar dados de corretor" onClick={() => { setEditingUserId(user.id); setEditingBroker(user.broker ? { name: user.broker.name, phone: user.broker.phone, creci: user.broker.creci, job_title: user.broker.job_title === "Gestor" ? "Gestor" : "Corretor", active: user.broker.active, auto_assign: user.broker.auto_assign } : null); }}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" disabled={busyId === user.id} aria-label={`Remover ${user.email}`} onClick={() => void handleRemove(user.id, user.email, user.status)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editingUserId !== null} onOpenChange={(open) => { if (!open && !savingBroker) { setEditingUserId(null); setEditingBroker(null); } }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>Dados comerciais</DialogTitle><DialogDescription>Defina se {editingUser?.email} é corretor e se participa da distribuição de leads.</DialogDescription></DialogHeader>
          <form onSubmit={(event) => void handleSaveBroker(event)} className="space-y-4">
            <div className="flex items-center gap-2"><Checkbox id="edit-user-is-broker" checked={editingBroker !== null} onCheckedChange={(checked) => setEditingBroker(checked === true ? emptyBrokerInput() : null)} /><Label htmlFor="edit-user-is-broker">Este usuário é corretor</Label></div>
            {editingBroker ? <BrokerFields value={editingBroker} onChange={setEditingBroker} prefix="edit-broker" /> : <p className="rounded-md bg-secondary/50 p-3 text-sm text-muted-foreground">Ao salvar, o cadastro comercial será desativado e não receberá novos leads pelo rodízio. O histórico será preservado.</p>}
            <DialogFooter><Button type="button" variant="outline" disabled={savingBroker} onClick={() => { setEditingUserId(null); setEditingBroker(null); }}>Cancelar</Button><Button type="submit" disabled={savingBroker}>{savingBroker ? "Salvando..." : "Salvar dados comerciais"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
