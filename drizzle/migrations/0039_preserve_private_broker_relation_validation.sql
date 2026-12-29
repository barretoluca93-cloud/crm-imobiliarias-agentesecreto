ALTER FUNCTION public.crm_validate_relations() SECURITY DEFINER;
ALTER FUNCTION public.crm_validate_relations() SET search_path=public;
REVOKE EXECUTE ON FUNCTION public.crm_validate_relations() FROM PUBLIC,anon,authenticated;