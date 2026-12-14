CREATE OR REPLACE FUNCTION public.crm_account_usage(_owner uuid)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'workspaces', (SELECT count(*) FROM public.crm_workspaces WHERE owner_id = _owner),
    'leads', (SELECT count(*) FROM public.crm_leads l JOIN public.crm_workspaces w ON w.id = l.workspace_id
              WHERE w.owner_id = _owner),
    'users', 1 + (SELECT count(DISTINCT lower(m.email)) FROM public.crm_workspace_members m JOIN public.crm_workspaces w ON w.id = m.workspace_id
              WHERE w.owner_id = _owner
                AND lower(m.email) IS DISTINCT FROM (SELECT lower(u.email) FROM auth.users u WHERE u.id = _owner))
  );
$$;