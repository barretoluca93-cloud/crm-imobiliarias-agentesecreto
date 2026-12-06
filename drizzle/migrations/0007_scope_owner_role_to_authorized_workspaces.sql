ALTER TABLE public.crm_workspace_members
  DROP CONSTRAINT IF EXISTS crm_workspace_members_role_check;

ALTER TABLE public.crm_workspace_members
  ADD CONSTRAINT crm_workspace_members_role_check
  CHECK (
    role IN ('owner', 'editor', 'viewer')
    AND workspace_id IS NOT NULL
  );

CREATE OR REPLACE FUNCTION public.crm_workspace_role(_workspace_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _role TEXT;
DECLARE _owner UUID;
BEGIN
  IF auth.uid() IS NULL OR _workspace_id IS NULL THEN RETURN NULL; END IF;

  SELECT w.owner_id INTO _owner FROM public.crm_workspaces w WHERE w.id = _workspace_id;
  IF _owner = auth.uid() THEN RETURN 'owner'; END IF;

  SELECT m.role INTO _role
  FROM public.crm_workspace_members m
  WHERE m.user_id = auth.uid()
    AND m.status = 'active'
    AND m.workspace_id = _workspace_id
  ORDER BY CASE WHEN m.role = 'owner' THEN 0 ELSE 1 END
  LIMIT 1;

  RETURN _role;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_workspace_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_workspace_role(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.crm_can_manage_global_owners() FROM PUBLIC, anon, authenticated, service_role;

DROP POLICY IF EXISTS "Owners and members can view workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can invite workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can update workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can remove workspace users" ON public.crm_workspace_members;

CREATE POLICY "Owners and members can view workspace users" ON public.crm_workspace_members FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.crm_workspace_is_owner(workspace_id)
  );

CREATE POLICY "Owners can invite workspace users" ON public.crm_workspace_members FOR INSERT TO authenticated
  WITH CHECK (
    workspace_id IS NOT NULL
    AND owner_id = public.crm_workspace_owner_id(workspace_id)
    AND public.crm_workspace_is_owner(workspace_id)
    AND status = 'pending'
    AND user_id IS NULL
    AND lower(email) <> lower(COALESCE((select auth.jwt()) ->> 'email', ''))
  );

CREATE POLICY "Owners can update workspace users" ON public.crm_workspace_members FOR UPDATE TO authenticated
  USING (workspace_id IS NOT NULL AND public.crm_workspace_is_owner(workspace_id))
  WITH CHECK (
    workspace_id IS NOT NULL
    AND owner_id = public.crm_workspace_owner_id(workspace_id)
    AND public.crm_workspace_is_owner(workspace_id)
  );

CREATE POLICY "Owners can remove workspace users" ON public.crm_workspace_members FOR DELETE TO authenticated
  USING (workspace_id IS NOT NULL AND public.crm_workspace_is_owner(workspace_id));