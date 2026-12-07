import { createHmac, randomBytes } from 'node:crypto';
import { isPublicWebhookUrl } from '@/lib/operations';
export async function createEndpointSecret(endpointId: string) {
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const secret = randomBytes(32).toString('hex');
 const { error } = await supabaseAdmin.from('crm_webhook_secrets').insert({endpoint_id:endpointId,signing_secret:secret});
 if(error) throw new Error('Não foi possível salvar a assinatura do webhook.');
 return secret;
}
export async function startPendingDeliveries(workspaceId: string, recordId: string) {
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const {data,error} = await supabaseAdmin.from('crm_webhook_deliveries').select('id').eq('workspace_id',workspaceId).eq('status','Pendente').is('workflow_run_id',null).contains('payload',{record_id:recordId}).order('created_at').limit(30);
 if(error) throw new Error('O registro foi salvo, mas suas notificações não puderam ser iniciadas.');
 if(!data?.length) return;
 const {startRun} = await import('@lovable.dev/workflows-sdk');
 const {webhookDelivery} = await import('@/lib/workflows/webhook-delivery');
 for(const delivery of data) {
  const run = await startRun(webhookDelivery,{deliveryId:delivery.id},{idempotencyKey:`hook:${delivery.id}`});
  const {error:saveError}=await supabaseAdmin.from('crm_webhook_deliveries').update({workflow_run_id:run.runId}).eq('id',delivery.id);
  if(saveError) throw saveError;
 }
}
export async function deliverWebhook(deliveryId: string) {
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {data:delivery,error}=await supabaseAdmin.from('crm_webhook_deliveries').select('*').eq('id',deliveryId).maybeSingle();
 if(error) throw error;
 if(!delivery || ['Entregue','Cancelado'].includes(delivery.status)) return {skipped:true};
 const [ep,sec]=await Promise.all([supabaseAdmin.from('crm_webhook_endpoints').select('url,active').eq('id',delivery.endpoint_id).eq('workspace_id',delivery.workspace_id).maybeSingle(),supabaseAdmin.from('crm_webhook_secrets').select('signing_secret').eq('endpoint_id',delivery.endpoint_id).maybeSingle()]);
 if(ep.error || sec.error) throw new Error('Não foi possível carregar o destino.');
 if(!ep.data?.active) {
  const {error:e}=await supabaseAdmin.from('crm_webhook_deliveries').update({status:'Cancelado'}).eq('id',delivery.id); if(e) throw e; return {skipped:true};
 }
 if(!isPublicWebhookUrl(ep.data.url) || !sec.data) throw new Error('Destino ou assinatura inválidos.');
 const body=JSON.stringify(delivery.payload);
 const signature=createHmac('sha256',sec.data.signing_secret).update(body).digest('hex');
 let status: number|null=null;
 try {
  const response=await fetch(ep.data.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json','X-Digikasa-Delivery':delivery.id,'X-Digikasa-Signature':`sha256=${signature}`},body});
  status=response.status; await response.body?.cancel();
  if(!response.ok) throw new Error(`O destino respondeu HTTP ${status}.`);
  const {error:e}=await supabaseAdmin.from('crm_webhook_deliveries').update({status:'Entregue',attempts:delivery.attempts+1,response_status:status,delivered_at:new Date().toISOString(),error_message:null}).eq('id',delivery.id);
  if(e) throw e;
  return {delivered:true,status};
 } catch(err) {
  const message=err instanceof Error?err.message:'Falha no envio.';
  const {error:e}=await supabaseAdmin.from('crm_webhook_deliveries').update({status:'Falhou',attempts:delivery.attempts+1,response_status:status,error_message:message.slice(0,500),next_attempt_at:new Date(Date.now()+3600000).toISOString()}).eq('id',delivery.id);
  if(e) throw e;
  throw new Error(message);
 }
}
export async function pendingWebhookIds() {
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {data,error}=await supabaseAdmin.from('crm_webhook_deliveries').select('id').in('status',['Pendente','Falhou']).lte('next_attempt_at',new Date().toISOString()).order('next_attempt_at').limit(20);
 if(error) throw error; return data??[];
}
