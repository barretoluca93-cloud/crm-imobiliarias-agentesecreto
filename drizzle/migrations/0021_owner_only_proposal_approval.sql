CREATE OR REPLACE FUNCTION public.crm_guard_proposal_approval() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _ws uuid; _protected boolean := false;
BEGIN
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(),'') NOT IN ('authenticated','anon') AND session_user IN ('postgres','supabase_admin')) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN _ws := OLD.workspace_id; ELSE _ws := NEW.workspace_id; END IF;
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.crm_workspaces WHERE id = _ws) THEN RETURN OLD; END IF;
  IF TG_OP <> 'DELETE' THEN _protected := NEW.status = 'Aprovada'; END IF;
  IF TG_OP <> 'INSERT' THEN _protected := _protected OR OLD.status = 'Aprovada'; END IF;
  IF _protected AND NOT (coalesce(public.crm_workspace_is_owner(_ws),false)
      AND (TG_OP <> 'UPDATE' OR coalesce(public.crm_workspace_is_owner(OLD.workspace_id),false))) THEN
    RAISE EXCEPTION 'Somente Proprietários podem aprovar ou alterar propostas aprovadas.' USING ERRCODE='42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_guard_proposal_approval() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER aa_guard_proposal_approval BEFORE INSERT OR UPDATE OR DELETE ON public.crm_proposals FOR EACH ROW EXECUTE FUNCTION public.crm_guard_proposal_approval();