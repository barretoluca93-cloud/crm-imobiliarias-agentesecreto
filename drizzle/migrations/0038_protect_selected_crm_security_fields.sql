ALTER TABLE public.crm_workspace_members ADD COLUMN invited_by uuid;
UPDATE public.crm_workspace_members SET invited_by=owner_id;
CREATE FUNCTION public.crm_guard_invitation_issuer() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  PERFORM 1 FROM public.crm_workspaces WHERE id=OLD.workspace_id FOR UPDATE;
  RETURN OLD;
 END IF;
 PERFORM 1 FROM public.crm_workspaces WHERE id=NEW.workspace_id FOR UPDATE;
 IF TG_OP='INSERT' THEN NEW.invited_by:=coalesce(auth.uid(),NEW.invited_by,NEW.owner_id);
 ELSIF NEW.invited_by IS DISTINCT FROM OLD.invited_by OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
  RAISE EXCEPTION 'A origem do convite não pode ser alterada' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a0_guard_invitation_issuer BEFORE INSERT OR UPDATE OR DELETE ON public.crm_workspace_members FOR EACH ROW EXECUTE FUNCTION public.crm_guard_invitation_issuer();
CREATE FUNCTION public.crm_revoke_issuer_invitations() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF OLD.user_id IS NOT NULL AND OLD.status='active' AND OLD.role='owner' THEN
  IF TG_OP='DELETE' THEN
   DELETE FROM public.crm_workspace_members WHERE workspace_id=OLD.workspace_id AND invited_by=OLD.user_id AND status='pending';
  ELSIF NEW.status<>'active' OR NEW.role<>'owner' THEN
   DELETE FROM public.crm_workspace_members WHERE workspace_id=OLD.workspace_id AND invited_by=OLD.user_id AND status='pending';
  END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER revoke_issuer_invitations AFTER UPDATE OR DELETE ON public.crm_workspace_members FOR EACH ROW EXECUTE FUNCTION public.crm_revoke_issuer_invitations();
CREATE OR REPLACE FUNCTION public.claim_crm_invitations_for_user(_user_id uuid,_email text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _verified_email text;
BEGIN
 IF _user_id IS NULL THEN RETURN; END IF;
 SELECT email INTO _verified_email FROM auth.users WHERE id=_user_id AND email_confirmed_at IS NOT NULL;
 IF _verified_email IS NULL OR trim(_verified_email)='' OR _email IS NULL OR lower(trim(_email))<>lower(trim(_verified_email)) THEN RETURN; END IF;
 PERFORM 1 FROM public.crm_workspaces w WHERE EXISTS (SELECT 1 FROM public.crm_workspace_members m WHERE m.workspace_id=w.id AND lower(m.email)=lower(trim(_verified_email)) AND m.status='pending' AND m.user_id IS NULL) ORDER BY w.id FOR UPDATE;
 UPDATE public.crm_workspace_members m SET user_id=_user_id,status='active',joined_at=now()
 WHERE lower(m.email)=lower(trim(_verified_email)) AND m.status='pending' AND m.user_id IS NULL
 AND EXISTS (SELECT 1 FROM public.crm_workspaces w WHERE w.id=m.workspace_id AND (w.owner_id=m.invited_by OR EXISTS (SELECT 1 FROM public.crm_workspace_members issuer WHERE issuer.workspace_id=m.workspace_id AND issuer.user_id=m.invited_by AND issuer.status='active' AND issuer.role='owner')));
END $$;
CREATE FUNCTION public.crm_pin_record_dates() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.created_at:=now(); ELSE NEW.created_at:=OLD.created_at; END IF;
 IF TG_TABLE_NAME='crm_leads' THEN
  IF TG_OP='INSERT' THEN NEW.first_contact_at:=NULL; NEW.closed_at:=NULL;
  ELSE
   IF OLD.first_contact_at IS NULL AND NEW.first_contact_at IS NOT NULL AND pg_trigger_depth()>1 THEN NEW.first_contact_at:=now(); ELSE NEW.first_contact_at:=OLD.first_contact_at; END IF;
   NEW.closed_at:=OLD.closed_at;
  END IF;
 ELSIF TG_TABLE_NAME='crm_consents' THEN
  IF TG_OP='INSERT' THEN NEW.recorded_at:=now(); ELSE NEW.recorded_at:=OLD.recorded_at; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a0_pin_record_dates BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_pin_record_dates();
CREATE TRIGGER a0_pin_record_dates BEFORE INSERT OR UPDATE ON public.crm_properties FOR EACH ROW EXECUTE FUNCTION public.crm_pin_record_dates();
CREATE TRIGGER a0_pin_record_dates BEFORE INSERT OR UPDATE ON public.crm_proposals FOR EACH ROW EXECUTE FUNCTION public.crm_pin_record_dates();
CREATE TRIGGER a0_pin_record_dates BEFORE INSERT OR UPDATE ON public.crm_consents FOR EACH ROW EXECUTE FUNCTION public.crm_pin_record_dates();
CREATE OR REPLACE FUNCTION public.crm_activity_completion() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status<>'Concluída' THEN NEW.completed_at:=NULL;
 ELSIF TG_OP='INSERT' THEN NEW.completed_at:=now();
 ELSIF OLD.status IS DISTINCT FROM NEW.status THEN NEW.completed_at:=now();
 ELSE NEW.completed_at:=OLD.completed_at;
 END IF;
 RETURN NEW;
END $$;
REVOKE SELECT, UPDATE ON public.crm_api_keys FROM authenticated, anon;
REVOKE SELECT(key_hash), UPDATE(request_count,last_used_at) ON public.crm_api_keys FROM authenticated, anon;
GRANT SELECT(id,owner_id,workspace_id,name,key_prefix,is_active,request_count,last_used_at,created_at) ON public.crm_api_keys TO authenticated;
GRANT UPDATE(name,is_active) ON public.crm_api_keys TO authenticated;
CREATE FUNCTION public.crm_initialize_key_usage() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN NEW.request_count:=0; NEW.last_used_at:=NULL; NEW.created_at:=now(); RETURN NEW; END $$;
CREATE TRIGGER initialize_key_usage BEFORE INSERT ON public.crm_api_keys FOR EACH ROW EXECUTE FUNCTION public.crm_initialize_key_usage();
ALTER POLICY brokers_read ON public.crm_brokers USING (public.crm_workspace_is_owner(workspace_id));
CREATE FUNCTION public.crm_broker_labels(_workspace_id uuid) RETURNS TABLE(id uuid,name text,active boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT b.id,b.name,b.active FROM public.crm_brokers b WHERE b.workspace_id=_workspace_id AND public.crm_workspace_can_access(_workspace_id) ORDER BY b.name,b.id;
$$;
REVOKE ALL ON FUNCTION public.crm_broker_labels(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.crm_broker_labels(uuid) TO authenticated,service_role;