CREATE OR REPLACE FUNCTION public.delete_crm_workspace(_workspace_id uuid, _confirmation_name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _name text;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(public.crm_workspace_is_owner(_workspace_id), false) THEN
    RAISE EXCEPTION 'Somente Proprietários podem remover este empreendimento' USING ERRCODE = '42501';
  END IF;
  SELECT name INTO _name FROM public.crm_workspaces WHERE id = _workspace_id FOR UPDATE;
  IF _name IS NULL THEN RAISE EXCEPTION 'Empreendimento não encontrado'; END IF;
  IF _confirmation_name IS DISTINCT FROM _name THEN RAISE EXCEPTION 'Digite o nome exato do empreendimento para confirmar'; END IF;
  DELETE FROM public.crm_api_keys WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_leads WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_context_items WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_lead_columns WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_list_options WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_workspace_members WHERE workspace_id = _workspace_id;
  DELETE FROM public.crm_workspaces WHERE id = _workspace_id;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_crm_workspace(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_crm_workspace(uuid, text) TO authenticated;
COMMENT ON FUNCTION public.delete_crm_workspace(uuid, text) IS 'Atomically removes an authorized workspace and all workspace-scoped CRM data after exact name confirmation.';