DO $$
DECLARE _definition text;
BEGIN
  SELECT pg_get_functiondef('public.crm_guard_commercial_results()'::regprocedure) INTO _definition;
  IF position('session_user IN (''postgres'',''supabase_admin'')' IN _definition) = 0 THEN RAISE EXCEPTION 'Unexpected commercial guard definition'; END IF;
  _definition := replace(_definition, 'session_user IN (''postgres'',''supabase_admin'')', 'session_user IN (''postgres'',''supabase_admin'',''supabase_auth_admin'')');
  EXECUTE _definition;
END;
$$;