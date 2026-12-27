import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, KeyRound, Play, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createApiKeyFn, deleteApiKeyFn, toggleApiKeyFn } from "@/lib/crm.functions";
import { accessQueryOptions, apiKeysQueryOptions, resolveSelectedWorkspace } from "@/lib/crm-queries";

export const Route = createFileRoute("/_authenticated/api-area")({
  head: () => ({
    meta: [
      { title: "API por Empreendimento — Agente Secreto CRM" },
      { name: "description", content: "Chaves de API, documentação REST e testador ao vivo." },
      { property: "og:title", content: "API por Empreendimento — Agente Secreto CRM" },
      { property: "og:description", content: "Chaves de API, documentação REST e testador ao vivo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const workspaceId = await resolveSelectedWorkspace(context.queryClient);
    if (!workspaceId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(accessQueryOptions(workspaceId)),
      context.queryClient.ensureQueryData(apiKeysQueryOptions(workspaceId)),
    ]);
  },
  component: ApiAreaPage,
});

const ENDPOINTS = [
  { method: "GET", path: "/api/public/v1/leads", desc: "Listar leads: etapa, temperatura, search, telefone normalizado, broker_id, pipeline_id, property_id, limit (até 1000) e offset; resposta inclui total e has_more. O filtro alerta continua aplicado à página." },
  { method: "POST", path: "/api/public/v1/leads", desc: "Adicionar um lead (objeto JSON) ou lote de leads (array JSON)" },
  { method: "GET", path: "/api/public/v1/leads/{id_ou_STJ-0001}", desc: "Consultar um lead por UUID ou código STJ-0001" },
  { method: "PATCH", path: "/api/public/v1/leads/{id_ou_STJ-0001}", desc: "Alterar campos editáveis, incluindo custom_fields, ou usar append_historico; campos omitidos são preservados" },
  { method: "PUT", path: "/api/public/v1/leads/{id_ou_STJ-0001}", desc: "Atualização parcial, como PATCH; campos automáticos e identificação do empreendimento não são editáveis" },
  { method: "DELETE", path: "/api/public/v1/leads/{id_ou_STJ-0001}", desc: "Excluir um lead do CRM" },
  { method: "GET", path: "/api/public/v1/colunas", desc: "Listar colunas manuais, column_key, tipo e opções; use limit/offset e has_more para consultar todas" },
  { method: "POST", path: "/api/public/v1/colunas", desc: "Adicionar nova coluna personalizada de dados do lead" },
  { method: "DELETE", path: "/api/public/v1/colunas?column_key=chave", desc: "Remover uma coluna personalizada de leads" },
  { method: "GET", path: "/api/public/v1/painel", desc: "Obter indicadores automáticos do Painel Comercial e funil" },
  { method: "GET", path: "/api/public/v1/listas", desc: "Listar todas as listas suspensas por categoria" },
  { method: "POST", path: "/api/public/v1/listas", desc: "Adicionar nova opção em qualquer lista suspensa" },
  { method: "DELETE", path: "/api/public/v1/listas/{id}", desc: "Remover opção de lista suspensa" },
  { method: "PATCH", path: "/api/public/v1/listas/{id}", desc: "Alterar opção de lista suspensa" },
  { method: "GET", path: "/api/public/v1/contexto", desc: "Ler todas as informações do Contexto do empreendimento" },
  { method: "PUT", path: "/api/public/v1/contexto", desc: "Alterar ou criar item do Contexto do empreendimento" },
  { method: "DELETE", path: "/api/public/v1/contexto?field_key=campo", desc: "Excluir um campo do contexto" },
  { method: "GET", path: "/api/public/v1/imoveis", desc: "Consultar imóveis: search, status, type, purpose, city, minPrice, maxPrice, bedrooms, limit e offset" },
  { method: "POST", path: "/api/public/v1/imoveis", desc: "Cadastrar imóvel com code, title, property_type, purpose, preços, endereço, quartos, área e status" },
  { method: "PATCH", path: "/api/public/v1/imoveis/{uuid}", desc: "Editar imóvel sem alterar os campos omitidos; GET e DELETE também disponíveis" },
  { method: "GET", path: "/api/public/v1/corretores", desc: "Cadastros comerciais gerenciados visualmente em Usuários; GET/POST na coleção e GET/PATCH/PUT/DELETE por UUID" },
  { method: "GET", path: "/api/public/v1/funis", desc: "Funis: name, purpose, stages (array em ordem), won_stage, lost_stage; CRUD completo" },
  { method: "GET", path: "/api/public/v1/atividades", desc: "Agenda: title, activity_type, starts_at/ends_at (ISO 8601 com fuso), lead_id, property_id, broker_id, status e notes; CRUD completo" },
  { method: "GET", path: "/api/public/v1/propostas", desc: "Propostas: title, lead_id, property_id, broker_id, offered_value, payment_terms, valid_until, status e decision_notes; CRUD completo" },
  { method: "GET", path: "/api/public/v1/metas", desc: "Metas individuais/coletivas: title, broker_id opcional, metric, target, starts_on, ends_on; CRUD completo" },
  { method: "GET", path: "/api/public/v1/consentimentos", desc: "Consentimentos: lead_id, purpose, legal_basis, status e evidence; CRUD completo" },
  { method: "GET", path: "/api/public/v1/solicitacoes", desc: "Solicitações LGPD: lead_id, request_type, status, details, resolution, received_on e due_on; CRUD completo" },
  { method: "GET", path: "/api/public/v1/webhooks", desc: "Destinos assinados: name, url, events e active; CRUD completo; segredo retornado somente na criação" },
  { method: "GET", path: "/api/public/v1/conversas", desc: "Conversas do agente (planos Agente e Comando): filtros search, status, lead_id, from e to (AAAA-MM-DD), limit (até 100) e offset; a lista traz o resumo, sem o texto completo. Com formato=csv baixa a planilha completa (até 10.000 conversas)" },
  { method: "POST", path: "/api/public/v1/conversas", desc: "Registrar conversa do agente: lead_id, agent_name, occurred_at (ISO 8601 com fuso) e conversation obrigatórios; external_id único evita duplicar a mesma conversa" },
  { method: "GET", path: "/api/public/v1/conversas/{uuid}", desc: "Consultar conversa completa, com dicas de melhoria e resolução; PATCH altera só os campos informados e DELETE exclui" },
  { method: "GET", path: "/api/public/v1/eventos", desc: "Eventos sem dados pessoais; filtros since (ISO 8601), limit e offset; para automações e n8n próprio" },
  { method: "GET", path: "/api/public/v1/duplicados", desc: "Possíveis leads duplicados por telefone/e-mail na mesma conta; limit e offset" },
  { method: "GET", path: "/api/public/v1/openapi", desc: "Especificação OpenAPI pública com campos, operações, autenticação e paginação" },
] as const;

const SAMPLE_LEAD_JSON = JSON.stringify(
  {
    nome: "Mariana Costa",
    whatsapp: "(11) 98765-4321",
    origem_lead: "WhatsApp",
    interesse_principal: "Morar",
    tipo_unidade: "Apartamento 2 quartos",
    etapa_funil: "Novo lead",
    temperatura: "Quente",
    proxima_acao: "Enviar apresentação",
  },
  null,
  2,
);

function ApiAreaPage() {
  const queryClient = useQueryClient();
  const { workspaceId, workspace } = useWorkspace();
  const { data: keys } = useSuspenseQuery(apiKeysQueryOptions(workspaceId));
  const { data: access } = useSuspenseQuery(accessQueryOptions(workspaceId));
  const createKey = useServerFn(createApiKeyFn);
  const toggleKey = useServerFn(toggleApiKeyFn);
  const deleteKey = useServerFn(deleteApiKeyFn);

  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);

  // Live API explorer state
  const [testApiKey, setTestApiKey] = useState("");
  const [testMethod, setTestMethod] = useState<"GET" | "POST" | "PATCH" | "PUT" | "DELETE">("GET");
  const [testPath, setTestPath] = useState("/api/public/v1/leads");
  const [testBody, setTestBody] = useState(SAMPLE_LEAD_JSON);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ status: number; ms: number; body: string } | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  if (!access.isOwner) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Acesso restrito ao proprietário</CardTitle>
          <CardDescription>Somente o proprietário do CRM pode visualizar e gerenciar as chaves de API.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  async function handleCreateKey(e: FormEvent) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreating(true);
    try {
      const res = await createKey({ data: { workspaceId, name: newKeyName.trim() } });
      setRevealedKey(res.rawKey);
      setTestApiKey(res.rawKey);
      setNewKeyName("");
      await queryClient.invalidateQueries({ queryKey: ["crm", "api-keys", workspaceId] });
      toast.success("Chave de API criada. Copie e guarde agora.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar chave.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(id: string, is_active: boolean) {
    try {
      await toggleKey({ data: { workspaceId, id, is_active } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "api-keys", workspaceId] });
      toast.success(is_active ? "Chave ativada." : "Chave desativada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao alterar chave.");
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Revogar e excluir a chave "${name}"?`)) return;
    try {
      await deleteKey({ data: { workspaceId, id } });
      await queryClient.invalidateQueries({ queryKey: ["crm", "api-keys", workspaceId] });
      toast.success("Chave removida.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir chave.");
    }
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Copiado para a área de transferência.");
    setTimeout(() => setCopied(false), 1800);
  }

  async function runLiveTest(e: FormEvent) {
    e.preventDefault();
    if (!testApiKey.trim()) {
      toast.error("Informe uma chave de API para testar.");
      return;
    }
    setRunning(true);
    const started = performance.now();
    try {
      const target = new URL(testPath, window.location.origin);
      if (target.origin !== window.location.origin || !target.pathname.startsWith("/api/public/v1/")) {
        throw new Error("O testador aceita apenas endereços da API deste CRM.");
      }
      const init: RequestInit = {
        method: testMethod,
        headers: {
          Authorization: `Bearer ${testApiKey.trim()}`,
          ...(testMethod !== "GET" && testMethod !== "DELETE" ? { "Content-Type": "application/json" } : {}),
        },
      };
      if (testMethod !== "GET" && testMethod !== "DELETE" && testBody.trim()) {
        init.body = testBody;
      }
      const resp = await fetch(target, { ...init, redirect: "error" });
      const text = await resp.text();
      const ms = Math.round(performance.now() - started);
      setResult({ status: resp.status, ms, body: text });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["crm", "api-keys", workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ["crm", "workspace"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na requisição.");
    } finally {
      setRunning(false);
    }
  }

  const curlSnippet = `curl -X POST "${origin}/api/public/v1/leads" \\
  -H "Authorization: Bearer ${revealedKey ?? "SUA_CHAVE_API"}" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ nome: "Carlos Silva", whatsapp: "(11) 99999-0000", origem_lead: "WhatsApp", temperatura: "Quente" })}'`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="crm-kicker">Integrações & Automação</p>
          <h1 className="text-3xl font-semibold text-foreground">Área de API REST</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Requisições para ler, adicionar, alterar e excluir dados somente de {workspace.name}.
          </p>
        </div>
        <Badge variant="outline" className="crm-badge-ok border-0 px-3 py-1 font-mono text-xs">
          CORS liberado
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4 text-brand-bronze" />
            Chaves de API
          </CardTitle>
          <CardDescription>
            Envie a chave no header <code className="font-mono text-xs">Authorization: Bearer sk_stj_...</code> ou{" "}
            <code className="font-mono text-xs">X-API-Key</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleCreateKey(e)} className="flex flex-wrap gap-2">
            <Input
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Nome da integração (ex: Site, n8n, Zapier)"
              className="max-w-md flex-1"
              required
            />
            <Button type="submit" disabled={creating}>
              <Plus className="mr-1.5 h-4 w-4" />
              Gerar chave de API
            </Button>
          </form>

          {revealedKey ? (
            <div className="rounded-md border border-brand-bronze/40 bg-accent/60 p-3.5">
              <p className="text-xs font-semibold text-foreground">
                Nova chave gerada (exibida apenas uma vez — copie agora):
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded bg-card px-3 py-2 font-mono text-xs">{revealedKey}</code>
                <Button size="sm" variant="outline" onClick={() => void copyText(revealedKey)}>
                  {copied ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                  Copiar
                </Button>
              </div>
            </div>
          ) : null}

          <div className="divide-y divide-border rounded-md border border-border">
            {keys.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Nenhuma chave criada ainda. Gere sua primeira chave acima para conectar integrações.
              </p>
            ) : (
              keys.map((k) => (
                <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{k.name}</span>
                      <code className="rounded bg-secondary px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {k.key_prefix}
                      </code>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {k.request_count} requisições
                      {k.last_used_at ? ` · Último uso: ${new Date(k.last_used_at).toLocaleString("pt-BR")}` : " · Nunca usada"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={k.is_active} onCheckedChange={(checked) => void handleToggle(k.id, checked)} />
                      <span className="text-xs text-muted-foreground">{k.is_active ? "Ativa" : "Pausada"}</span>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Excluir ${k.name}`} onClick={() => void handleDelete(k.id, k.name)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Endpoints disponíveis</CardTitle>
            <CardDescription>
              URL base: <code className="font-mono text-xs">{origin}/api/public/v1</code>. Respostas 400 indicam dados inválidos, 409 conflitos e 500 falhas internas para nova tentativa.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Todos os campos editáveis de Leads podem ser enviados em POST, PUT e PATCH. Para colunas
              adicionadas manualmente, consulte GET /colunas e envie os valores em <code>custom_fields</code>,
              usando a <code>column_key</code> (não o nome exibido). Exemplo: <code>{'{"custom_fields":{"profissao":"Engenheiro","andar_desejado":8}}'}</code>.
              Em PUT/PATCH, <code>null</code> ou texto vazio limpa uma célula; outras células são preservadas.
              GET devolve todos os campos armazenados e os indicadores automáticos, que são somente leitura.
            </p>
            <div className="divide-y divide-border rounded-md border border-border">
              {ENDPOINTS.map((ep) => (
                <button
                  type="button"
                  key={`${ep.method}-${ep.path}`}
                  onClick={() => {
                    setTestMethod(ep.method as "GET" | "POST" | "PATCH" | "PUT" | "DELETE");
                    setTestPath(ep.path.replace("{id_ou_STJ-0001}", "STJ-0001").replace("{id}", ""));
                  }}
                  className="flex w-full items-start gap-2.5 p-2.5 text-left transition-colors hover:bg-secondary/50"
                >
                  <Badge variant="outline" className="mt-0.5 w-16 shrink-0 justify-center font-mono text-[10px]">
                    {ep.method}
                  </Badge>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-foreground">{ep.path}</p>
                    <p className="text-xs text-muted-foreground">{ep.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Exemplo rápido (cURL)</Label>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => void copyText(curlSnippet)}>
                  <Copy className="mr-1 h-3 w-3" />
                  Copiar cURL
                </Button>
              </div>
              <pre className="overflow-x-auto rounded-md bg-sidebar p-3 font-mono text-[11px] leading-relaxed text-sidebar-foreground">
                {curlSnippet}
              </pre>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Testador de API ao vivo</CardTitle>
            <CardDescription>Execute requisições reais contra o CRM usando sua chave de API.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void runLiveTest(e)} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="test-key">Chave de API (Bearer)</Label>
                <Input
                  id="test-key"
                  value={testApiKey}
                  onChange={(e) => setTestApiKey(e.target.value)}
                  placeholder="sk_stj_..."
                  className="font-mono text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Select value={testMethod} onValueChange={(v) => setTestMethod(v as typeof testMethod)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GET">GET</SelectItem>
                    <SelectItem value="POST">POST</SelectItem>
                    <SelectItem value="PATCH">PATCH</SelectItem>
                    <SelectItem value="PUT">PUT</SelectItem>
                    <SelectItem value="DELETE">DELETE</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={testPath}
                  onChange={(e) => setTestPath(e.target.value)}
                  className="col-span-2 font-mono text-xs"
                />
              </div>
              {testMethod !== "GET" && testMethod !== "DELETE" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="test-body">Corpo JSON</Label>
                  <Textarea
                    id="test-body"
                    rows={7}
                    value={testBody}
                    onChange={(e) => setTestBody(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              ) : null}
              <Button type="submit" disabled={running} className="w-full">
                <Play className="mr-1.5 h-4 w-4" />
                {running ? "Enviando..." : "Enviar requisição"}
              </Button>
            </form>

            {result ? (
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Badge
                    variant="outline"
                    className={`border-0 font-mono ${result.status < 300 ? "crm-badge-ok" : "crm-badge-danger"}`}
                  >
                    HTTP {result.status}
                  </Badge>
                  <span className="font-mono text-muted-foreground">{result.ms} ms</span>
                </div>
                <pre className="max-h-72 overflow-auto rounded-md bg-sidebar p-3 font-mono text-[11px] leading-relaxed text-sidebar-foreground">
                  {result.body}
                </pre>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}