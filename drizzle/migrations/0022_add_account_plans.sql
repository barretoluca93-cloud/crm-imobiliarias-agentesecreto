CREATE TABLE public.crm_account_plans (
  user_id uuid PRIMARY KEY,
  plan text NOT NULL DEFAULT 'recruta' CHECK (plan IN ('recruta','agente','comando')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.crm_account_plans TO authenticated;
GRANT ALL ON public.crm_account_plans TO service_role;
ALTER TABLE public.crm_account_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own plan" ON public.crm_account_plans FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

INSERT INTO public.crm_account_plans (user_id, plan)
SELECT DISTINCT owner_id, 'comando' FROM public.crm_workspaces ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.crm_account_plan(_owner uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT plan FROM public.crm_account_plans WHERE user_id = _owner), 'recruta');
$$;

CREATE OR REPLACE FUNCTION public.crm_plan_limit(_plan text, _resource text)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _plan
    WHEN 'recruta' THEN CASE _resource WHEN 'workspaces' THEN 1 WHEN 'leads' THEN 50 WHEN 'users' THEN 2 END
    WHEN 'agente' THEN CASE _resource WHEN 'workspaces' THEN 3 WHEN 'leads' THEN 1000 WHEN 'users' THEN 5 END
    ELSE NULL END;
$$;

CREATE OR REPLACE FUNCTION public.crm_account_usage(_owner uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'workspaces', (SELECT count(*) FROM public.crm_workspaces WHERE owner_id = _owner),
    'leads', (SELECT count(*) FROM public.crm_leads l JOIN public.crm_workspaces w ON w.id = l.workspace_id
              LEFT JOIN public.crm_pipelines p ON p.id = l.pipeline_id
              WHERE w.owner_id = _owner
                AND l.etapa_funil <> COALESCE(p.won_stage,'Fechado') AND l.etapa_funil <> COALESCE(p.lost_stage,'Perdido')),
    'users', 1 + (SELECT count(DISTINCT lower(m.email)) FROM public.crm_workspace_members m JOIN public.crm_workspaces w ON w.id = m.workspace_id
              WHERE w.owner_id = _owner AND m.user_id IS DISTINCT FROM _owner)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_crm_plan(_workspace_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _owner uuid; _plan text;
BEGIN
  IF _workspace_id IS NOT NULL THEN
    SELECT owner_id INTO _owner FROM public.crm_workspaces w WHERE w.id = _workspace_id
      AND (w.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM public.crm_workspace_members m WHERE m.workspace_id = w.id AND m.user_id = auth.uid() AND m.status = 'active'));
  END IF;
  _owner := COALESCE(_owner, auth.uid());
  _plan := public.crm_account_plan(_owner);
  RETURN jsonb_build_object('plan', _plan, 'usage', public.crm_account_usage(_owner),
    'limits', jsonb_build_object('workspaces', public.crm_plan_limit(_plan,'workspaces'), 'leads', public.crm_plan_limit(_plan,'leads'), 'users', public.crm_plan_limit(_plan,'users')));
END $$;
GRANT EXECUTE ON FUNCTION public.get_my_crm_plan(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.crm_account_usage(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.crm_account_plan(uuid) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.crm_enforce_plan_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _owner uuid; _plan text; _limit int; _used int; _res text;
BEGIN
  IF TG_TABLE_NAME = 'crm_workspaces' THEN _owner := NEW.owner_id; _res := 'workspaces';
  ELSE SELECT owner_id INTO _owner FROM public.crm_workspaces WHERE id = NEW.workspace_id;
    _res := CASE TG_TABLE_NAME WHEN 'crm_leads' THEN 'leads' ELSE 'users' END;
  END IF;
  IF _owner IS NULL THEN RETURN NEW; END IF;
  IF _res = 'users' AND (NEW.user_id = _owner OR EXISTS (SELECT 1 FROM public.crm_workspace_members m JOIN public.crm_workspaces w ON w.id = m.workspace_id WHERE w.owner_id = _owner AND lower(m.email) = lower(NEW.email))) THEN RETURN NEW; END IF;
  _plan := public.crm_account_plan(_owner);
  _limit := public.crm_plan_limit(_plan, _res);
  IF _limit IS NULL THEN RETURN NEW; END IF;
  _used := (public.crm_account_usage(_owner) ->> _res)::int;
  IF _used >= _limit THEN
    RAISE EXCEPTION 'PLAN_LIMIT:%:%', _res, _limit USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER crm_workspaces_plan_limit BEFORE INSERT ON public.crm_workspaces FOR EACH ROW EXECUTE FUNCTION public.crm_enforce_plan_limits();
CREATE TRIGGER crm_leads_plan_limit BEFORE INSERT ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_enforce_plan_limits();
CREATE TRIGGER crm_members_plan_limit BEFORE INSERT ON public.crm_workspace_members FOR EACH ROW EXECUTE FUNCTION public.crm_enforce_plan_limits();