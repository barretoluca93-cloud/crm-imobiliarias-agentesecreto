import { createFileRoute } from "@tanstack/react-router";
import { Bot, LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/agente")({
  head: () => crmHead("Agente (IA)", "Área reservada para configurar o agente de vendas do CRM Digikasa, com acesso limitado a informações não sensíveis."),
  component: AgentPage,
});

function AgentPage() {
  const { workspace } = useWorkspace();
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold">Agente (IA)</h1>
          <p className="mt-2 break-words text-sm text-muted-foreground">Assistente de vendas para {workspace.name}.</p>
        </div>
        <Badge variant="outline" className="shrink-0">Protótipo · IA não conectada · Planos Agente e Comando</Badge>
      </header>

      <section aria-labelledby="agent-status" className="rounded-lg bg-accent p-6 sm:p-8">
        <Bot aria-hidden="true" className="mb-5 h-8 w-8 text-primary" />
        <h2 id="agent-status" className="text-2xl font-semibold">Seu agente será configurado aqui</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-accent-foreground">Esta área está preparada para receber as instruções, o conhecimento comercial e os acessos do agente. Por enquanto, ele não está ativo, não responde a mensagens e não consulta nem altera dados do CRM.</p>
      </section>

      <section aria-labelledby="agent-chat" className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border p-5"><h2 id="agent-chat" className="text-lg font-semibold">Conversa com o agente</h2><p id="agent-prototype-notice" className="mt-1 text-sm text-muted-foreground">Prévia visual. O envio ficará disponível quando seu agente real for conectado.</p></div>
        <div className="flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center"><Bot aria-hidden="true" className="mb-3 h-7 w-7 text-primary" /><p className="font-medium">Como posso apoiar suas vendas?</p><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Aqui você poderá pedir orientações sobre o CRM, estratégias comerciais e sugestões de funis personalizados.</p><p className="mt-4 text-xs text-muted-foreground">Mensagem ilustrativa — não gerada por IA.</p></div>
        <div className="space-y-3 border-t border-border p-5"><Label htmlFor="agent-message">Mensagem para o agente</Label><Textarea id="agent-message" disabled aria-describedby="agent-prototype-notice" placeholder="Ex.: Sugira um funil de vendas para este empreendimento." rows={3} /><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Nenhuma mensagem é enviada ou armazenada.</p><Button disabled><Send aria-hidden="true" className="mr-2 h-4 w-4" />Enviar mensagem</Button></div></div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section aria-labelledby="agent-capabilities" className="min-w-0">
          <h2 id="agent-capabilities" className="text-lg font-semibold">Capacidades previstas</h2>
          <dl className="mt-4 divide-y divide-border">
            <div className="py-4"><dt className="font-medium">Conhecer o CRM</dt><dd className="mt-2 text-sm leading-6 text-muted-foreground">Entender as áreas, os campos e o funcionamento do CRM para orientar a equipe.</dd></div>
            <div className="py-4"><dt className="font-medium">Apoiar as vendas</dt><dd className="mt-2 text-sm leading-6 text-muted-foreground">Ajudar com estratégias de atendimento, qualificação, negociação e acompanhamento comercial.</dd></div>
            <div className="py-4"><dt className="font-medium">Montar funis personalizados</dt><dd className="mt-2 text-sm leading-6 text-muted-foreground">Propor etapas e ações adaptadas à operação de cada empreendimento, com aprovação antes de aplicar alterações.</dd></div>
          </dl>
        </section>

        <section aria-labelledby="agent-access" className="min-w-0">
          <div className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" /><h2 id="agent-access" className="text-lg font-semibold">Acesso limitado ao CRM</h2></div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Na configuração futura, somente informações autorizadas e sem dados sensíveis poderão ser disponibilizadas ao agente.</p>
          <h3 className="mt-5 text-sm font-semibold">Informações previstas para avaliação</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground"><li>Guia de uso e estrutura do CRM.</li><li>Etapas dos funis e regras comerciais.</li><li>Contexto do empreendimento, após revisão do conteúdo.</li></ul>
          <div className="mt-6 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2"><LockKeyhole aria-hidden="true" className="h-4 w-4 shrink-0" /><h3 className="text-sm font-semibold">Nenhum acesso liberado</h3></div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Dados pessoais de leads e corretores, documentos, credenciais, chaves de API e registros privados não serão disponibilizados nesta etapa.</p>
          </div>
        </section>
      </div>

      <footer className="border-t border-border pt-5 text-sm leading-6 text-muted-foreground">A ativação fica para uma próxima etapa, após definir as instruções do agente, revisar o conhecimento permitido e aprovar suas ações.</footer>
    </div>
  );
}