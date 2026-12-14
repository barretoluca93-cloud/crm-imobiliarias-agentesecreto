ALTER TABLE public.crm_audit_events
  ADD COLUMN source text NOT NULL DEFAULT 'app' CHECK (source IN ('app','api','system')),
  ADD COLUMN actor_label text,
  ADD COLUMN api_key_id uuid,
  ADD COLUMN api_key_name text;

CREATE INDEX IF NOT EXISTS crm_audit_events_ws_created_idx ON public.crm_audit_events (workspace_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.crm_record_audit()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _before jsonb; _after jsonb; _row jsonb; _id uuid; _workspace uuid; _event text; _audit uuid;
 _ignore text[] := ARRAY['updated_at','key_hash','request_count','last_used_at','assignment_cursor'];
 _uid uuid := auth.uid(); _source text := 'system'; _label text; _key_id uuid; _key_name text; _key_owner uuid; _hdr text;
BEGIN
 IF TG_OP <> 'INSERT' THEN _before := to_jsonb(OLD) - _ignore; END IF;
 IF TG_OP <> 'DELETE' THEN _after := to_jsonb(NEW) - _ignore; END IF;
 IF TG_OP = 'UPDATE' AND _before = _after THEN RETURN NEW; END IF;
 _row := COALESCE(_after,_before); _id := (_row->>'id')::uuid;
 _workspace := CASE WHEN TG_TABLE_NAME = 'crm_workspaces' THEN _id ELSE (_row->>'workspace_id')::uuid END;
 IF _workspace IS NULL OR NOT EXISTS(SELECT 1 FROM public.crm_workspaces WHERE id=_workspace) THEN IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END IF;

 IF _uid IS NOT NULL THEN
  _source := 'app';
 ELSIF coalesce(auth.role(), current_setting('role', true)) = 'service_role' THEN
  BEGIN _hdr := current_setting('request.headers', true)::json->>'x-crm-api-key'; EXCEPTION WHEN others THEN _hdr := NULL; END;
  IF _hdr ~ '^[0-9a-fA-F-]{36}$' THEN
   SELECT k.id, k.name, k.owner_id INTO _key_id, _key_name, _key_owner FROM public.crm_api_keys k WHERE k.id = _hdr::uuid AND k.workspace_id = _workspace;
   IF _key_id IS NOT NULL THEN _source := 'api'; _uid := _key_owner; END IF;
  END IF;
 END IF;
 IF _uid IS NOT NULL THEN
  SELECT COALESCE(NULLIF(p.full_name,''), u.email) INTO _label FROM auth.users u LEFT JOIN public.crm_profiles p ON p.user_id = u.id WHERE u.id = _uid;
 END IF;

 INSERT INTO public.crm_audit_events(workspace_id,entity,record_id,operation,actor_user_id,before_data,after_data,source,actor_label,api_key_id,api_key_name)
 VALUES(_workspace,TG_TABLE_NAME,_id,TG_OP,_uid,_before,_after,_source,_label,_key_id,_key_name) RETURNING id INTO _audit;
 _event := CASE TG_TABLE_NAME WHEN 'crm_leads' THEN 'lead' WHEN 'crm_properties' THEN 'property' WHEN 'crm_proposals' THEN 'proposal' WHEN 'crm_activities' THEN 'activity' ELSE NULL END;
 IF _event IS NOT NULL THEN
  _event := _event || CASE TG_OP WHEN 'INSERT' THEN '.created' WHEN 'UPDATE' THEN '.updated' ELSE '.deleted' END;
  INSERT INTO public.crm_webhook_deliveries(workspace_id,endpoint_id,payload)
  SELECT _workspace,e.id,jsonb_build_object('event_id',_audit,'event',_event,'workspace_id',_workspace,'record_id',_id,'occurred_at',now()) FROM public.crm_webhook_endpoints e WHERE e.workspace_id=_workspace AND e.active AND _event=ANY(e.events);
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $function$;

CREATE TRIGGER record_audit AFTER INSERT OR UPDATE ON public.crm_workspaces FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_lead_columns FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_list_options FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_context_items FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_workspace_members FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_api_keys FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_webhook_endpoints FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();