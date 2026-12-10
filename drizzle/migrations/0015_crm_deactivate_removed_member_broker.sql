CREATE OR REPLACE FUNCTION public.crm_deactivate_removed_member_broker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.crm_brokers
  SET active = false,
      auto_assign = false,
      updated_at = now()
  WHERE workspace_id = OLD.workspace_id
    AND lower(email) = lower(OLD.email);
  RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.crm_deactivate_removed_member_broker() FROM public, anon;

DROP TRIGGER IF EXISTS crm_deactivate_removed_member_broker_trigger ON public.crm_workspace_members;
CREATE TRIGGER crm_deactivate_removed_member_broker_trigger
BEFORE DELETE ON public.crm_workspace_members
FOR EACH ROW
EXECUTE FUNCTION public.crm_deactivate_removed_member_broker();