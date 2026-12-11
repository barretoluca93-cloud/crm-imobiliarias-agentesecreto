CREATE OR REPLACE FUNCTION public.claim_crm_invitations_for_user(_user_id uuid, _email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _verified_email text;
BEGIN
  IF _user_id IS NULL THEN RETURN; END IF;
  SELECT email INTO _verified_email FROM auth.users
    WHERE id = _user_id AND email_confirmed_at IS NOT NULL;
  IF _verified_email IS NULL OR trim(_verified_email) = '' THEN RETURN; END IF;
  IF _email IS NULL OR lower(trim(_email)) <> lower(trim(_verified_email)) THEN RETURN; END IF;
  UPDATE public.crm_workspace_members
    SET user_id = _user_id, status = 'active', joined_at = now()
    WHERE lower(email) = lower(trim(_verified_email)) AND status = 'pending' AND user_id IS NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_crm_invitations_for_user(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_crm_invitations_for_user(uuid, text) TO service_role;
CREATE OR REPLACE FUNCTION public.claim_crm_invitations()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := (select auth.uid()); _verified_email text;
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  SELECT email INTO _verified_email FROM auth.users WHERE id = _uid AND email_confirmed_at IS NOT NULL;
  IF _verified_email IS NULL THEN RETURN; END IF;
  PERFORM public.claim_crm_invitations_for_user(_uid, _verified_email);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_crm_invitations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_crm_invitations() TO authenticated, service_role;