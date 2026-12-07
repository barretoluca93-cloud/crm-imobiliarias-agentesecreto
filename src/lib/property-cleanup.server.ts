import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
export async function collectPropertyPaths(client: SupabaseClient<Database>, workspaceId: string, propertyId?: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    let query = client.from('crm_property_files').select('storage_path').eq('workspace_id', workspaceId).order('id').range(offset,offset+999);
    if (propertyId) query = query.eq('property_id',propertyId);
    const {data,error}=await query; if(error) throw new Error(error.message);
    paths.push(...(data??[]).map((file)=>file.storage_path));
    if((data?.length??0)<1000) return paths;
  }
}
// Call only after an authorized deletion succeeded; paths are gathered through
// the caller's workspace-scoped read before the metadata disappears.
export async function removeDeletedPropertyObjects(paths: readonly string[]) {
  if(!paths.length) return;
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  for(let offset=0;offset<paths.length;offset+=100) {
    const {error}=await supabaseAdmin.storage.from('crm-property-files').remove(paths.slice(offset,offset+100));
    if(error) throw new Error('Cadastro removido, mas alguns arquivos não puderam ser eliminados.');
  }
}