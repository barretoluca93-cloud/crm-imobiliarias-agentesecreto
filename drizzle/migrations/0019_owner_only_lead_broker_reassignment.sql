CREATE OR REPLACE FUNCTION public.crm_guard_lead_broker() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.broker_id IS NOT DISTINCT FROM OLD.broker_id THEN RETURN NEW; END IF;
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(),'') NOT IN ('authenticated','anon') AND session_user IN ('postgres','supabase_admin')) THEN RETURN NEW; END IF;
  IF coalesce(public.crm_workspace_is_owner(NEW.workspace_id),false) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Somente Proprietários podem alterar o corretor responsável.' USING ERRCODE='42501';
END;
$$;
REVOKE ALL ON FUNCTION public.crm_guard_lead_broker() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER zz_guard_lead_broker BEFORE UPDATE OF broker_id ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_guard_lead_broker();