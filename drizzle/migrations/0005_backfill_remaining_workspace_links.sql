CREATE OR REPLACE FUNCTION public.crm_assign_workspace_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.workspace_id IS NOT NULL AND NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    RAISE EXCEPTION 'O empreendimento de um registro não pode ser alterado';
  END IF;
  IF NEW.workspace_id IS NULL THEN
    SELECT w.id INTO NEW.workspace_id FROM public.crm_workspaces w WHERE w.owner_id = NEW.owner_id ORDER BY w.created_at ASC LIMIT 1;
  END IF;
  IF NEW.workspace_id IS NULL THEN RAISE EXCEPTION 'Empreendimento não encontrado'; END IF;
  RETURN NEW;
END;
$$;

WITH owners AS (
  SELECT owner_id FROM public.crm_leads
  UNION SELECT owner_id FROM public.crm_lead_columns
  UNION SELECT owner_id FROM public.crm_list_options
  UNION SELECT owner_id FROM public.crm_context_items
  UNION SELECT owner_id FROM public.crm_api_keys
  UNION SELECT owner_id FROM public.crm_workspace_members
)
INSERT INTO public.crm_workspaces (owner_id, name)
SELECT o.owner_id, COALESCE(
  NULLIF((SELECT c.value FROM public.crm_context_items c WHERE c.owner_id = o.owner_id AND c.field_key = 'nome' ORDER BY c.updated_at DESC LIMIT 1), ''),
  'SkyTower Jacaré'
)
FROM owners o
WHERE NOT EXISTS (SELECT 1 FROM public.crm_workspaces w WHERE w.owner_id = o.owner_id);

UPDATE public.crm_leads t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_lead_columns t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_list_options t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_context_items t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_api_keys t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_workspace_members t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
