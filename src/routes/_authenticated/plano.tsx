import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { Badge } from "@/components/ui/badge";
import { accountPlanQueryOptions, billingStatusQueryOptions } from "@/lib/crm-queries";
import { getPlan, PLANS, type PlanResource, type PaidPlanId } from "@/lib/plans";
import { crmHead } from "@/lib/route-head";

import { z } from "zod";
import { startSubscriptionFn, confirmSubscriptionFn, cancelSubscriptionFn, changeSubscriptionPlanFn } from "@/lib/billing.functions";
import { billingStatusLabel } from "@/lib/billing";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/plano")({
  validateSearch: z.object({ preapproval_id: z.string().optional() }),
  head: () => crmHead("Plano", "Plano contratado, uso da conta e comparativo dos planos Recruta, Agente e Comando."),
  component: PlanPage,
});

const USAGE: { key: PlanResource; label: string }[] = [
  { key: "workspaces", label: "Empreendimentos" },
  { key: "leads", label: "Leads" },
  { key: "users", label: "Usuários" },
];

function PlanPage() {
  const { workspaceId } = useWorkspace();
  const { data, isPending, isError } = useQuery(accountPlanQueryOptions(workspaceId));
  const current = getPlan(data?.plan);
  const { data: billing, isError: billingError } = useQuery(billingStatusQueryOptions(workspaceId));
  const { preapproval_id } = Route.useSearch();
  const qc = useQueryClient();
  const start = useServerFn(startSubscriptionFn);
  const confirm = useServerFn(confirmSubscriptionFn);
  const cancel = useServerFn(cancelSubscriptionFn);
  const changePlan = useServerFn(changeSubscriptionPlanFn);
  const [switchTo, setSwitchTo] = useState<PaidPlanId | null>(null);
  const [chosen, setChosen] = useState<PaidPlanId | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["crm"] });
  const checkout = useMutation({ mutationFn: start, onSuccess: ({ url }) => { void invalidate(); window.location.assign(url); } });
  const confirmation = useMutation({ mutationFn: confirm, onSuccess: ({ status }) => {
    setNotice(status === "authorized" ? "Assinatura conferida no Mercado Pago. O plano será atualizado conforme o período autorizado." : "O Mercado Pago ainda não confirmou uma assinatura ativa.");
    void invalidate();
  } });
  const cancellation = useMutation({ mutationFn: cancel, onSuccess: () => { setNotice("Renovação cancelada. Seu acesso permanece até o fim do período informado."); void invalidate(); } });
  const switching = useMutation({ mutationFn: changePlan, onSuccess: () => { setNotice("Mudança solicitada. O novo plano será liberado após uma cobrança aprovada no novo valor."); void invalidate(); } });
  const checkedReturn = useRef<string | null>(null);
  useEffect(() => {
    if (preapproval_id && /^[A-Za-z0-9]{1,64}$/.test(preapproval_id) && billing?.isOwner && checkedReturn.current !== preapproval_id) {
      checkedReturn.current = preapproval_id;
      confirmation.mutate({ data: { workspaceId, preapprovalId: preapproval_id } });
    }
  }, [preapproval_id, billing?.isOwner, workspaceId, confirmation.mutate]);
  const sub = billing?.subscription;
  const busy = checkout.isPending || confirmation.isPending || cancellation.isPending || switching.isPending;
  const error = checkout.error ?? confirmation.error ?? cancellation.error ?? switching.error;
  const canSwitch = sub?.status === "authorized" && !!sub.preapprovalId;
  const hasOpenSubscription = !!sub && (sub.status !== "cancelled" || !!(sub.paidUntil && Date.parse(sub.paidUntil) > Date.now()));
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="border-b border-border pb-5">
        <h1 className="text-3xl font-semibold">Plano</h1>
        <p className="mt-2 text-sm text-muted-foreground">Contrate Agente ou Comando com cobrança mensal automática no cartão pelo Mercado Pago. O Recruta continua grátis.</p>
      </header>

      {isError ? <p className="text-sm text-destructive">Não foi possível carregar o plano.</p> : null}
      {data ? (
        <section aria-labelledby="current-plan" className="rounded-lg bg-accent p-6">
          <p className="text-sm font-medium text-muted-foreground">Plano atual</p>
          <h2 id="current-plan" className="mt-1 text-2xl font-semibold">{current.name} · {current.price}</h2>
          {data.usage ? <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            {USAGE.map(({ key, label }) => {
              const used = data.usage?.[key] ?? 0;
              const limit = data.limits[key];
              const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
              return (
                <div key={key} className="rounded-md bg-card p-4">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold">{used.toLocaleString("pt-BR")} {limit ? `de ${limit.toLocaleString("pt-BR")}` : "· ilimitado"}</dd>
                  {limit ? <div className="mt-2 h-1.5 rounded-full bg-muted"><div className={`h-1.5 rounded-full ${pct >= 100 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div> : null}
                </div>
              );
            })}
          </dl> : <p className="mt-3 text-sm text-muted-foreground">O uso da conta é visível somente para o titular.</p>}
        </section>
      ) : isPending ? <p className="text-sm text-muted-foreground">Carregando plano…</p> : null}

      <section aria-label="Pagamento da conta" className="space-y-3 rounded-lg border border-border p-6">
        <h2 className="text-lg font-semibold">Pagamento da conta</h2>
        <p className="text-sm text-muted-foreground">Cobranças reais: esta conexão não é de teste. O cartão é informado somente na página do Mercado Pago. Entre lá com o mesmo e-mail usado neste CRM.</p>
        {billingError ? <p className="text-sm text-destructive">Não foi possível carregar a assinatura. Atualize a página para tentar novamente.</p> : !billing ? <p className="text-sm text-muted-foreground">Carregando assinatura…</p> : !billing.isOwner ? <p className="text-sm text-muted-foreground">Somente o titular da conta pode contratar e gerenciar a assinatura.</p> : sub ? (
          <div className="space-y-3">
            <p className="text-sm font-medium">{getPlan(sub.plan).name} · {billingStatusLabel(sub.status)}</p>
            {sub.changePending ? <p className="text-sm text-muted-foreground">Mudança pendente: o plano atual permanece até uma cobrança aprovada no novo valor. Se a solicitação falhou, use novamente o botão do plano escolhido para tentar concluir.</p> : null}
            {sub.paidUntil ? <p className="text-sm text-muted-foreground">Período informado pelo Mercado Pago: até {new Date(sub.paidUntil).toLocaleDateString("pt-BR")}. Ao cancelar, você mantém o acesso até essa data.</p> : null}
            <div className="flex flex-wrap gap-2">
              {sub.status === "pending" ? <Button disabled={busy} onClick={() => setChosen(sub.plan)}>Continuar contratação</Button> : null}
              {sub.preapprovalId ? <Button variant="outline" disabled={busy} onClick={() => confirmation.mutate({ data: { workspaceId, preapprovalId: sub.preapprovalId! } })}>{confirmation.isPending ? "Conferindo…" : "Conferir assinatura"}</Button> : null}
              {sub.status !== "cancelled" ? <Button variant="outline" disabled={busy || !sub.preapprovalId} onClick={() => setCancelOpen(true)}>Cancelar assinatura</Button> : null}
            </div>
            {canSwitch ? <p className="text-sm text-muted-foreground">Você pode mudar entre Agente e Comando a qualquer momento nos cartões abaixo. Para voltar ao Recruta, cancele a assinatura.</p> : hasOpenSubscription ? <p className="text-sm text-muted-foreground">Para trocar de plano, aguarde a confirmação da assinatura ou cancele a contratação pendente.</p> : null}
          </div>
        ) : <p className="text-sm text-muted-foreground">Nenhuma assinatura de cartão registrada. Seu plano atual permanece até você autorizar uma contratação.</p>}
        {error ? <p role="alert" className="break-words text-sm text-destructive">{error.message}</p> : null}
        {notice ? <p role="status" className="text-sm">{notice}</p> : null}
      </section>

      <section aria-label="Planos disponíveis" className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <article key={plan.id} className={`rounded-lg border bg-card p-6 ${plan.id === current.id && data ? "border-primary ring-1 ring-primary" : "border-border"}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted-foreground">{plan.tag}</p>
              {plan.id === current.id && data ? <Badge>Seu plano</Badge> : null}
            </div>
            <h2 className="mt-2 text-xl font-semibold">{plan.name}</h2>
            <p className="mt-1 text-2xl font-semibold">{plan.price}</p>
            <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{f}</li>
              ))}
            </ul>
            {plan.id !== "recruta" && billing?.isOwner && canSwitch && sub ? (sub.plan === plan.id && !sub.changePending ? <Button className="mt-5 w-full" variant="outline" disabled>Plano da assinatura</Button> : <Button className="mt-5 w-full" disabled={busy} onClick={() => setSwitchTo(plan.id as PaidPlanId)}>Mudar para {plan.name}</Button>) : plan.id === "recruta" && billing?.isOwner && canSwitch ? <Button className="mt-5 w-full" variant="outline" disabled={busy} onClick={() => setCancelOpen(true)}>Voltar ao Recruta</Button> : plan.id !== "recruta" && billing?.isOwner ? <Button className="mt-5 w-full" disabled={busy || hasOpenSubscription} onClick={() => setChosen(plan.id as PaidPlanId)}>Assinar {plan.name}</Button> : null}
          </article>
        ))}
      </section>
      <AlertDialog open={!!chosen} onOpenChange={(open) => { if (!open) setChosen(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Assinar {getPlan(chosen).name} no cartão?</AlertDialogTitle>
            <AlertDialogDescription>Você será levado ao Mercado Pago para autorizar {getPlan(chosen).price}, com renovação mensal automática. Esta é uma cobrança real, não de teste. Use o mesmo e-mail do CRM. O plano só será liberado após a confirmação do Mercado Pago.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (chosen) checkout.mutate({ data: { workspaceId, plan: chosen, origin: window.location.origin } }); }}>Ir ao Mercado Pago</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!switchTo} onOpenChange={(open) => { if (!open) setSwitchTo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mudar para o plano {getPlan(switchTo).name}?</AlertDialogTitle>
            <AlertDialogDescription>A assinatura no Mercado Pago passa a cobrar {getPlan(switchTo).price} nas próximas renovações, no mesmo cartão. Esta é uma cobrança real. O plano atual permanece até o Mercado Pago confirmar uma cobrança aprovada no novo valor.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (switchTo && sub) switching.mutate({ data: { workspaceId, subscriptionId: sub.id, plan: switchTo } }); }}>Confirmar mudança</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar a renovação?</AlertDialogTitle>
            <AlertDialogDescription>O Mercado Pago não fará novas cobranças desta assinatura. Seu acesso permanece até o fim do período informado, depois a conta volta ao Recruta, sem apagar os dados existentes.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter assinatura</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (sub) cancellation.mutate({ data: { workspaceId, subscriptionId: sub.id } }); }}>Confirmar cancelamento</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
