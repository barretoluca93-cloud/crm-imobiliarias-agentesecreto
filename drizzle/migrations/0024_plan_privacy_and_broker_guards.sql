REVOKE EXECUTE ON FUNCTION public.crm_account_plan(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.crm_guard_lead_broker_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.broker_id IS NULL THEN RETURN NEW; END IF;
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(),'') NOT IN ('authenticated','anon') AND session_user IN ('postgres','supabase_admin')) THEN RETURN NEW; END IF;
  IF coalesce(public.crm_workspace_is_owner(NEW.workspace_id),false) THEN RETURN NEW; END IF;
  NEW.broker_id := NULL;
  RETURN NEW;
END $$;

CREATE TRIGGER a0_guard_lead_broker_insert BEFORE INSERT ON public.crm_leads
FOR EACH ROW EXECUTE FUNCTION public.crm_guard_lead_broker_insert();

CREATE OR REPLACE FUNCTION public.crm_guard_proposal_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE _ws uuid; _protected boolean := false; _owner boolean;
BEGIN
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(),'') NOT IN ('authenticated','anon') AND session_user IN ('postgres','supabase_admin')) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN _ws := OLD.workspace_id; ELSE _ws := NEW.workspace_id; END IF;
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.crm_workspaces WHERE id = _ws) THEN RETURN OLD; END IF;
  _owner := coalesce(public.crm_workspace_is_owner(_ws),false)
    AND (TG_OP <> 'UPDATE' OR coalesce(public.crm_workspace_is_owner(OLD.workspace_id),false));
  IF TG_OP <> 'DELETE' THEN _protected := NEW.status = 'Aprovada'; END IF;
  IF TG_OP <> 'INSERT' THEN _protected := _protected OR OLD.status = 'Aprovada'; END IF;
  IF _protected AND NOT _owner THEN
    RAISE EXCEPTION 'Somente Proprietários podem aprovar ou alterar propostas aprovadas.' USING ERRCODE='42501';
  END IF;
  IF NOT _owner AND TG_OP = 'INSERT' AND (NEW.broker_id IS NOT NULL OR NEW.status <> 'Rascunho') THEN
    RAISE EXCEPTION 'Somente Proprietários podem definir o corretor ou o status da proposta.' USING ERRCODE='42501';
  END IF;
  IF NOT _owner AND TG_OP = 'UPDATE' AND (NEW.broker_id IS DISTINCT FROM OLD.broker_id OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Rascunho')) THEN
    RAISE EXCEPTION 'Somente Proprietários podem definir o corretor ou o status da proposta.' USING ERRCODE='42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $function$;