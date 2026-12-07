import { createWorkflow } from '@lovable.dev/workflows-sdk';
import { z } from 'zod';
import { deliverWebhook } from '@/lib/webhooks.server';
export const webhookDelivery=createWorkflow({id:'webhook-delivery',version:'v1',description:'Envia um aviso assinado de alteração do CRM.',input:z.object({deliveryId:z.string().uuid()})}).handler(async(ctx)=>{
 return await ctx.step('send-webhook',()=>deliverWebhook(ctx.input.deliveryId),{retry:{maxAttempts:3,backoff:'exponential',baseMs:5000},meta:{title:'Enviar aviso assinado',description:`Envia o aviso para o destino autorizado pelo Proprietário.
- Envia identificadores do evento e do registro, sem dados pessoais do cliente.
- Ignora avisos já entregues e destinos desativados.
- Mantém o mesmo identificador em novas tentativas para permitir deduplicação no destinatário.
- Registra o resultado da entrega e mantém falhas para recuperação.`}});
});
