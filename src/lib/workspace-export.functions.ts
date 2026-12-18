import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database, Json } from '@/integrations/supabase/types';
// Tables with a lead_id column, included in a single lead's privacy export.
const LEAD_EXPORT_TABLES: readonly string[]=['crm_leads','crm_activities','crm_proposals','crm_consents','crm_privacy_requests','crm_agent_conversations'];
export const exportWorkspaceDataFn=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({workspaceId:z.string().uuid(),leadId:z.string().uuid().optional()}).parse(input)).handler(async({data,context})=>{
 const {data:owner,error:accessError}=await context.supabase.rpc('crm_workspace_is_owner',{_workspace_id:data.workspaceId});
 if(accessError || !owner) throw new Error('Somente Proprietários podem exportar estes dados.');
 const tables=['crm_leads','crm_properties','crm_brokers','crm_pipelines','crm_activities','crm_proposals','crm_goals','crm_consents','crm_privacy_requests','crm_list_options','crm_context_items','crm_lead_columns','crm_property_files','crm_agent_conversations'] as const;
 const result: Record<string,Json>={exported_at:new Date().toISOString(),workspace_id:data.workspaceId};
 for(const table of tables) {
  if(data.leadId && !LEAD_EXPORT_TABLES.includes(table)) continue;
  const rows: Database['public']['Tables'][typeof table]['Row'][]=[];
  for(let offset=0;;offset+=1000) {
   let query=context.supabase.from(table).select('*').eq('workspace_id',data.workspaceId).order('id').range(offset,offset+999);
   if(data.leadId) query=query.filter(table==='crm_leads'?'id':'lead_id','eq',data.leadId);
   const {data:page,error}=await query; if(error) throw new Error(error.message);
   rows.push(...(page??[])); if((page?.length??0)<1000) break;
  }
  result[table]=rows as unknown as Json;
 }
 return result;
});