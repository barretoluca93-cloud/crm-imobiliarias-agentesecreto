CREATE OR REPLACE FUNCTION public.crm_enforce_plan_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _owner uuid; _plan text; _limit int; _used int; _res text; _member public.crm_workspace_members;
BEGIN
  IF TG_TABLE_NAME = 'crm_workspaces' THEN
    _owner := NEW.owner_id; _res := 'workspaces';
  ELSIF TG_TABLE_NAME = 'crm_leads' THEN
    SELECT owner_id INTO _owner FROM public.crm_workspaces WHERE id = NEW.workspace_id; _res := 'leads';
  ELSE
    SELECT owner_id INTO _owner FROM public.crm_workspaces WHERE id = NEW.workspace_id; _res := 'users';
    _member := NEW;
    IF _member.user_id = _owner OR EXISTS (SELECT 1 FROM public.crm_workspace_members m JOIN public.crm_workspaces w ON w.id = m.workspace_id WHERE w.owner_id = _owner AND lower(m.email) = lower(_member.email)) THEN
      RETURN NEW;
    END IF;
  END IF;
  IF _owner IS NULL THEN RETURN NEW; END IF;
  _plan := public.crm_account_plan(_owner);
  _limit := public.crm_plan_limit(_plan, _res);
  IF _limit IS NULL THEN RETURN NEW; END IF;
  _used := (public.crm_account_usage(_owner) ->> _res)::int;
  IF _used >= _limit THEN
    RAISE EXCEPTION 'PLAN_LIMIT:%:%', _res, _limit USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;