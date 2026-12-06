CREATE TABLE public.crm_workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  user_id UUID,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active')),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  joined_at TIMESTAMPTZ
);

CREATE INDEX crm_workspace_members_owner_idx ON public.crm_workspace_members (owner_id, invited_at DESC);
CREATE INDEX crm_workspace_members_user_idx ON public.crm_workspace_members (user_id);
CREATE UNIQUE INDEX crm_workspace_members_owner_email_idx ON public.crm_workspace_members (owner_id, lower(email));
CREATE UNIQUE INDEX crm_workspace_members_active_user_idx ON public.crm_workspace_members (user_id) WHERE status = 'active';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_workspace_members TO authenticated;
GRANT ALL ON public.crm_workspace_members TO service_role;

ALTER TABLE public.crm_workspace_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.crm_workspace_owner_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT owner_id FROM public.crm_workspace_members WHERE user_id = (select auth.uid()) AND status = 'active' LIMIT 1),
    (select auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.crm_workspace_members WHERE user_id = (select auth.uid()) AND status = 'active' LIMIT 1),
    'owner'
  );
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_is_owner()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.crm_workspace_members WHERE user_id = (select auth.uid()) AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_can_edit()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.crm_workspace_role() IN ('owner', 'editor');
$$;

REVOKE ALL ON FUNCTION public.crm_workspace_owner_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_is_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_can_edit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_workspace_owner_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_is_owner() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_can_edit() TO authenticated, service_role;

CREATE POLICY "Owners and members can view workspace users"
  ON public.crm_workspace_members FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()) OR user_id = (select auth.uid()));

CREATE POLICY "Owners can invite workspace users"
  ON public.crm_workspace_members FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND public.crm_workspace_is_owner()
    AND status = 'pending'
    AND user_id IS NULL
    AND lower(email) <> lower(COALESCE((select auth.jwt()) ->> 'email', ''))
  );

CREATE POLICY "Owners can update workspace users"
  ON public.crm_workspace_members FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner())
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());

CREATE POLICY "Owners can remove workspace users"
  ON public.crm_workspace_members FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());

DROP POLICY IF EXISTS "Users can view own leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Users can insert own leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Users can update own leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Users can delete own leads" ON public.crm_leads;
CREATE POLICY "Workspace users can view leads" ON public.crm_leads FOR SELECT TO authenticated
  USING (owner_id = public.crm_workspace_owner_id());
CREATE POLICY "Workspace editors can insert leads" ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can update leads" ON public.crm_leads FOR UPDATE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit())
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can delete leads" ON public.crm_leads FOR DELETE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());

DROP POLICY IF EXISTS "Owners can select lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Owners can insert lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Owners can update lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Owners can delete lead columns" ON public.crm_lead_columns;
CREATE POLICY "Workspace users can select lead columns" ON public.crm_lead_columns FOR SELECT TO authenticated
  USING (owner_id = public.crm_workspace_owner_id());
CREATE POLICY "Workspace editors can insert lead columns" ON public.crm_lead_columns FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can update lead columns" ON public.crm_lead_columns FOR UPDATE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit())
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can delete lead columns" ON public.crm_lead_columns FOR DELETE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());

DROP POLICY IF EXISTS "Users can view own list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Users can insert own list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Users can update own list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Users can delete own list options" ON public.crm_list_options;
CREATE POLICY "Workspace users can view list options" ON public.crm_list_options FOR SELECT TO authenticated
  USING (owner_id = public.crm_workspace_owner_id());
CREATE POLICY "Workspace editors can insert list options" ON public.crm_list_options FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can update list options" ON public.crm_list_options FOR UPDATE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit())
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can delete list options" ON public.crm_list_options FOR DELETE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());

DROP POLICY IF EXISTS "Users can view own context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Users can insert own context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Users can update own context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Users can delete own context items" ON public.crm_context_items;
CREATE POLICY "Workspace users can view context items" ON public.crm_context_items FOR SELECT TO authenticated
  USING (owner_id = public.crm_workspace_owner_id());
CREATE POLICY "Workspace editors can insert context items" ON public.crm_context_items FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can update context items" ON public.crm_context_items FOR UPDATE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit())
  WITH CHECK (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());
CREATE POLICY "Workspace editors can delete context items" ON public.crm_context_items FOR DELETE TO authenticated
  USING (owner_id = public.crm_workspace_owner_id() AND public.crm_workspace_can_edit());

DROP POLICY IF EXISTS "Users can view own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Users can insert own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Users can update own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Users can delete own api keys" ON public.crm_api_keys;
CREATE POLICY "Owners can view own api keys" ON public.crm_api_keys FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());
CREATE POLICY "Owners can insert own api keys" ON public.crm_api_keys FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());
CREATE POLICY "Owners can update own api keys" ON public.crm_api_keys FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner())
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());
CREATE POLICY "Owners can delete own api keys" ON public.crm_api_keys FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner());

CREATE OR REPLACE FUNCTION public.claim_crm_invitations_for_user(_user_id UUID, _email TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _invitation_id UUID;
BEGIN
  IF _user_id IS NULL OR _email IS NULL OR trim(_email) = '' THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.crm_workspace_members WHERE user_id = _user_id AND status = 'active') THEN RETURN; END IF;
  SELECT id INTO _invitation_id
    FROM public.crm_workspace_members
    WHERE lower(email) = lower(trim(_email)) AND status = 'pending' AND user_id IS NULL
    ORDER BY invited_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED;
  IF _invitation_id IS NOT NULL THEN
    UPDATE public.crm_workspace_members
      SET user_id = _user_id, status = 'active', joined_at = now()
      WHERE id = _invitation_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_crm_invitations_for_user(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_crm_invitations_for_user(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_crm_invitations()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.claim_crm_invitations_for_user((select auth.uid()), (select auth.jwt()) ->> 'email');
END;
$$;
REVOKE ALL ON FUNCTION public.claim_crm_invitations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_crm_invitations() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.on_crm_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.claim_crm_invitations_for_user(NEW.id, NEW.email);
  IF NOT EXISTS (SELECT 1 FROM public.crm_workspace_members WHERE user_id = NEW.id AND status = 'active') THEN
    PERFORM public.initialize_crm_workspace(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
