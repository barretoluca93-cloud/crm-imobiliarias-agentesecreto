import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Eraser, LockKeyhole, Send, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { PlanGate } from "@/components/PlanGate";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ASSISTANT_MAX_CHARS,
  ASSISTANT_SUGGESTIONS,
  trimHistory,
  type AssistantMessage,
} from "@/lib/assistant";
import { askAssistantFn } from "@/lib/assistant.functions";
import { canUseAiAssistant } from "@/lib/plans";
import { crmHead } from "@/lib/route-head";

export const Route = createFileRoute("/_authenticated/agente")({
  head: () =>
    crmHead(
      "Assistente (IA)",
      "Assistente de IA especialista em vendas imobiliárias e no uso do CRM, com acesso só a dados não sensíveis.",
    ),
  component: AgentPage,
});

function AgentPage() {
  const { workspaceId } = useWorkspace();
  return (
    <PlanGate allowed={canUseAiAssistant} feature="Assistente de IA" availableIn="no plano Comando">
      <AssistantChat key={workspaceId} />
    </PlanGate>
  );
}

const storageKey = (workspaceId: string) => `crm-assistente:${workspaceId}`;

function loadHistory(workspaceId: string): AssistantMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(
      window.sessionStorage.getItem(storageKey(workspaceId)) ?? "[]",
    );
    return Array.isArray(parsed) ? (parsed as AssistantMessage[]) : [];
  } catch {
    return [];
  }
}

function AssistantChat() {
  const { workspaceId, workspace } = useWorkspace();
  const ask = useServerFn(askAssistantFn);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => loadHistory(workspaceId));
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.sessionStorage.setItem(storageKey(workspaceId), JSON.stringify(messages));
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, workspaceId, pending]);

  async function send(text: string) {
    const content = text.trim().slice(0, ASSISTANT_MAX_CHARS);
    if (!content || pending) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setDraft("");
    setError("");
    setPending(true);
    try {
      const { reply } = await ask({ data: { workspaceId, messages: trimHistory(next.filter((message) => message.role === "user")) } });
      setMessages((current) => [...current, { role: "assistant", content: reply }]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "O assistente não respondeu agora. Tente novamente.",
      );
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(draft);
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section
        aria-labelledby="assistant-title"
        className="flex min-h-[calc(100vh-10rem)] min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0">
            <h1 id="assistant-title" className="text-2xl font-semibold">
              Assistente
            </h1>
            <p className="mt-1 break-words text-sm text-muted-foreground">
              Especialista em vendas e no CRM de {workspace.name}.
            </p>
          </div>
          {messages.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => {
                setMessages([]);
                setError("");
              }}
            >
              <Eraser className="mr-2 h-4 w-4" />
              Nova conversa
            </Button>
          ) : null}
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center px-2 py-10 text-center">
              <Bot aria-hidden="true" className="mb-3 h-8 w-8 text-primary" />
              <p className="font-medium">Como posso apoiar suas vendas?</p>
              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                Pergunte como usar o CRM, peça estratégias de atendimento e negociação ou um funil
                sob medida para este empreendimento.
              </p>
              <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
                {ASSISTANT_SUGGESTIONS.map((s) => (
                  <Button
                    key={s}
                    variant="outline"
                    size="sm"
                    className="h-auto whitespace-normal py-1.5 text-left"
                    onClick={() => void send(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${m.role === "user" ? "bg-muted" : "bg-primary text-primary-foreground"}`}
                aria-hidden="true"
              >
                {m.role === "user" ? (
                  <UserRound className="h-4 w-4" />
                ) : (
                  <Bot className="h-4 w-4" />
                )}
              </span>
              <div
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3.5 py-2.5 text-sm leading-6 ${m.role === "user" ? "bg-primary/10" : "bg-muted/60"}`}
              >
                <span className="sr-only">{m.role === "user" ? "Você: " : "Assistente: "}</span>
                {m.content}
              </div>
            </div>
          ))}
          {pending ? (
            <div className="flex gap-3">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
                aria-hidden="true"
              >
                <Bot className="h-4 w-4" />
              </span>
              <p className="rounded-lg bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground">
                Pensando…
              </p>
            </div>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}
          <div ref={endRef} />
        </div>

        <form onSubmit={onSubmit} className="space-y-2 border-t border-border p-4">
          <Label htmlFor="agent-message" className="sr-only">
            Mensagem para o assistente
          </Label>
          <Textarea
            id="agent-message"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={ASSISTANT_MAX_CHARS}
            rows={3}
            placeholder="Ex.: Sugira um funil de vendas para este empreendimento."
            disabled={pending}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Enter envia; Shift+Enter quebra linha. Confira as respostas antes de agir.
            </p>
            <Button type="submit" disabled={pending || !draft.trim()}>
              <Send className="mr-2 h-4 w-4" />
              Enviar
            </Button>
          </div>
        </form>
      </section>

      <aside className="space-y-4 text-sm">
        <section aria-labelledby="assistant-sees" className="rounded-lg border border-border p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            <h2 id="assistant-sees" className="font-semibold">
              O que o assistente vê
            </h2>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-6 text-muted-foreground">
            <li>Guia de uso e telas do CRM.</li>
            <li>Contexto do empreendimento.</li>
            <li>Funis e suas etapas.</li>
            <li>Totais de leads por etapa, temperatura, origem e prazo.</li>
            <li>Imóveis cadastrados (tipo, local, valores, status).</li>
            <li>Quantidade de atividades pendentes.</li>
          </ul>
        </section>
        <section aria-labelledby="assistant-hidden" className="rounded-lg border border-border p-4">
          <div className="flex items-center gap-2">
            <LockKeyhole aria-hidden="true" className="h-4 w-4 shrink-0" />
            <h2 id="assistant-hidden" className="font-semibold">
              O que fica de fora
            </h2>
          </div>
          <p className="mt-3 leading-6 text-muted-foreground">
            Nomes, telefones, e-mails, históricos e conversas de leads; dados de corretores;
            arquivos, chaves de API e dados de pagamento. O assistente também não altera nada no
            CRM.
          </p>
        </section>
      </aside>
    </div>
  );
}
