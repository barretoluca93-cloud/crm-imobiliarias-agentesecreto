import { createWorkflow } from '@lovable.dev/workflows-sdk';
import { deliverWebhook, pendingWebhookIds } from '@/lib/webhooks.server';
export const webhookRecovery=createWorkflow({id:'webhook-recovery',version:'v1',description:'Recupera avisos do CRM ainda não entregues.'}).handler(async(ctx)=>{
 const deliveries=await ctx.step('load-pending',()=>pendingWebhookIds(),{meta:{title:'Buscar avisos pendentes',description:'Busca até vinte avisos ainda não entregues cujo horário de tentativa chegou, priorizando os que esperam há mais tempo.'}});
 await Promise.all(deliveries.map((delivery)=>ctx.step(`recover-${delivery.id}`,()=>deliverWebhook(delivery.id),{retry:{maxAttempts:3,backoff:'exponential',baseMs:5000},meta:{title:'Reenviar aviso pendente',description:'Reenvia um aviso pendente com o mesmo identificador e assinatura; registra o resultado e adia falhas por uma hora, sem repetir avisos já entregues.',group:{id:'pending-deliveries',label:'Avisos pendentes'}}})));
});
