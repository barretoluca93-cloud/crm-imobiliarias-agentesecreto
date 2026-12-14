import { createWorkflow } from "@lovable.dev/workflows-sdk";
export const billingRecovery = createWorkflow({
  id: "billing-recovery", version: "v1", description: "Confere assinaturas e recupera atualizações não recebidas do Mercado Pago.",
}).handler(async (ctx) => {
  const rows = await ctx.step("load-subscriptions", async () => {
    const { subscriptionRecoveryIds } = await import("@/lib/mercadopago.server");
    return subscriptionRecoveryIds();
  }, { meta: { title: "Buscar assinaturas", description: "Busca até 200 assinaturas de cartão, priorizando as que esperam há mais tempo pela conferência, incluindo canceladas para conferir o fim do acesso." } });
  for (const row of rows) await ctx.step(`billing-sync-${row.id}`, async () => {
    const { syncSubscription } = await import("@/lib/mercadopago.server");
    return syncSubscription(row.mp_preapproval_id!);
  }, { retry: { maxAttempts: 3, backoff: "exponential", baseMs: 5000 }, meta: {
    title: "Conferir assinatura", description: `Confere uma assinatura diretamente no Mercado Pago.
- Autoriza Agente somente por R$ 97 mensais e Comando somente por R$ 297 mensais, em reais.
- O período informado pelo Mercado Pago define até quando o acesso vale.
- Cancelamentos preservam o acesso até o fim do período e não alteram planos concedidos manualmente.`, group: { id: "billing-subscriptions", label: "Assinaturas" },
  } });
});
