CREATE OR REPLACE FUNCTION public.crm_account_usage(_owner uuid)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'workspaces', (SELECT count(*) FROM public.crm_workspaces WHERE owner_id = _owner),
    'leads', (SELECT count(*) FROM public.crm_leads l JOIN public.crm_workspaces w ON w.id = l.workspace_id
              LEFT JOIN public.crm_pipelines p ON p.id = l.pipeline_id
              WHERE w.owner_id = _owner AND l.etapa_funil <> COALESCE(p.won_stage,'Fechado')),
    'users', 1 + (SELECT count(DISTINCT lower(m.email)) FROM public.crm_workspace_members m JOIN public.crm_workspaces w ON w.id = m.workspace_id
              WHERE w.owner_id = _owner
                AND lower(m.email) IS DISTINCT FROM (SELECT lower(u.email) FROM auth.users u WHERE u.id = _owner))
  );
$$;

CREATE OR REPLACE FUNCTION public.crm_guard_member_identity()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('authenticated','anon')
     AND (NEW.user_id IS DISTINCT FROM OLD.user_id OR lower(NEW.email) IS DISTINCT FROM lower(OLD.email)) THEN
    RAISE EXCEPTION 'O usuário de um acesso não pode ser alterado';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS crm_guard_member_identity ON public.crm_workspace_members;
CREATE TRIGGER crm_guard_member_identity BEFORE UPDATE ON public.crm_workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.crm_guard_member_identity();

CREATE OR REPLACE FUNCTION public.get_my_crm_plan(_workspace_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _owner uuid; _plan text;
BEGIN
  IF _workspace_id IS NOT NULL THEN
    SELECT owner_id INTO _owner FROM public.crm_workspaces w WHERE w.id = _workspace_id
      AND (w.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM public.crm_workspace_members m WHERE m.workspace_id = w.id AND m.user_id = auth.uid() AND m.status = 'active'));
  END IF;
  _owner := COALESCE(_owner, auth.uid());
  _plan := public.crm_account_plan(_owner);
  RETURN jsonb_build_object('plan', _plan,
    'usage', CASE WHEN _owner = auth.uid() THEN public.crm_account_usage(_owner) ELSE NULL END,
    'limits', jsonb_build_object('workspaces', public.crm_plan_limit(_plan,'workspaces'), 'leads', public.crm_plan_limit(_plan,'leads'), 'users', public.crm_plan_limit(_plan,'users')));
END $$;