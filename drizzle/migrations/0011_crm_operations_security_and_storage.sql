CREATE OR REPLACE FUNCTION public.crm_normalize_phone(_value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN length(n) IN (10,11) THEN '55'||n ELSE n END FROM (SELECT regexp_replace(coalesce(_value,''),'[^0-9]','','g') n) x $$;
ALTER TABLE public.crm_leads ADD COLUMN phone_normalized text GENERATED ALWAYS AS (public.crm_normalize_phone(whatsapp)) STORED;
CREATE INDEX leads_normalized_phone_idx ON public.crm_leads(workspace_id,phone_normalized);
CREATE OR REPLACE FUNCTION public.crm_mutate_record(_workspace_id uuid, _table text, _action text, _id uuid DEFAULT NULL, _payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE _keys text[]; _cols text; _select text; _sets text; _result jsonb; _k text;
BEGIN
 IF _table NOT IN ('crm_properties','crm_brokers','crm_pipelines','crm_activities','crm_proposals','crm_goals','crm_consents','crm_privacy_requests','crm_webhook_endpoints') THEN RAISE EXCEPTION 'Cadastro inválido'; END IF;
 IF NOT ((auth.uid() IS NOT NULL AND public.crm_workspace_can_access(_workspace_id)) OR current_user = 'service_role') THEN RAISE EXCEPTION 'Sem acesso' USING ERRCODE='42501'; END IF;
 IF _action = 'delete' THEN
  EXECUTE format('DELETE FROM public.%I WHERE id=$1 AND workspace_id=$2 RETURNING to_jsonb(%I.*)',_table,_table) INTO _result USING _id,_workspace_id;
 ELSIF _action IN ('create','update') THEN
  SELECT array_agg(k ORDER BY k) INTO _keys FROM jsonb_object_keys(_payload) k WHERE k NOT IN ('id','workspace_id','created_at','updated_at','google_event_id','assignment_cursor') AND EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.table_name=_table AND c.column_name=k);
  IF coalesce(array_length(_keys,1),0)=0 THEN RAISE EXCEPTION 'Nenhum dado informado'; END IF;
  SELECT string_agg(format('%I',k),','),string_agg(format('r.%I',k),','),string_agg(format('%I=r.%I',k,k),',') INTO _cols,_select,_sets FROM unnest(_keys) k;
  IF _action='create' THEN
   EXECUTE format('INSERT INTO public.%I (%s,workspace_id) SELECT %s,$2 FROM jsonb_populate_record(NULL::public.%I,$1) r RETURNING to_jsonb(%I.*)',_table,_cols,_select,_table,_table) INTO _result USING _payload,_workspace_id;
  ELSE
   EXECUTE format('UPDATE public.%I t SET %s FROM jsonb_populate_record(NULL::public.%I,$1) r WHERE t.id=$2 AND t.workspace_id=$3 RETURNING to_jsonb(t.*)',_table,_sets,_table) INTO _result USING _payload,_id,_workspace_id;
  END IF;
 ELSE RAISE EXCEPTION 'Operação inválida'; END IF;
 IF _result IS NULL THEN RAISE EXCEPTION 'Registro não encontrado ou sem permissão'; END IF;
 RETURN _result;
END; $$;
REVOKE EXECUTE ON FUNCTION public.crm_mutate_record(uuid,text,text,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.crm_mutate_record(uuid,text,text,uuid,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.crm_record_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _before jsonb; _after jsonb; _row jsonb; _id uuid; _workspace uuid; _event text; _audit uuid;
BEGIN
 IF TG_OP <> 'INSERT' THEN _before := to_jsonb(OLD); END IF;
 IF TG_OP <> 'DELETE' THEN _after := to_jsonb(NEW); END IF;
 IF TG_OP = 'UPDATE' AND (_before - 'updated_at') = (_after - 'updated_at') THEN RETURN NEW; END IF;
 _row := COALESCE(_after,_before); _id := (_row->>'id')::uuid; _workspace := (_row->>'workspace_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.crm_workspaces WHERE id=_workspace) THEN IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END IF;
 INSERT INTO public.crm_audit_events(workspace_id,entity,record_id,operation,actor_user_id,before_data,after_data) VALUES(_workspace,TG_TABLE_NAME,_id,TG_OP,auth.uid(),_before,_after) RETURNING id INTO _audit;
 _event := CASE TG_TABLE_NAME WHEN 'crm_leads' THEN 'lead' WHEN 'crm_properties' THEN 'property' WHEN 'crm_proposals' THEN 'proposal' WHEN 'crm_activities' THEN 'activity' ELSE NULL END;
 IF _event IS NOT NULL THEN
  _event := _event || CASE TG_OP WHEN 'INSERT' THEN '.created' WHEN 'UPDATE' THEN '.updated' ELSE '.deleted' END;
  INSERT INTO public.crm_webhook_deliveries(workspace_id,endpoint_id,payload)
  SELECT _workspace,e.id,jsonb_build_object('event_id',_audit,'event',_event,'workspace_id',_workspace,'record_id',_id,'occurred_at',now()) FROM public.crm_webhook_endpoints e WHERE e.workspace_id=_workspace AND e.active AND _event=ANY(e.events);
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.crm_erase_lead(_workspace_id uuid,_lead_id uuid,_confirmation_name text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _name text;
BEGIN
 IF auth.uid() IS NULL OR NOT COALESCE(public.crm_workspace_is_owner(_workspace_id),false) THEN RAISE EXCEPTION 'Somente Proprietários podem eliminar os dados' USING ERRCODE='42501'; END IF;
 SELECT nome INTO _name FROM public.crm_leads WHERE id=_lead_id AND workspace_id=_workspace_id FOR UPDATE;
 IF _name IS NULL OR _name IS DISTINCT FROM _confirmation_name THEN RAISE EXCEPTION 'Confirme o nome exato do lead'; END IF;
 DELETE FROM public.crm_activities WHERE lead_id=_lead_id AND workspace_id=_workspace_id;
 DELETE FROM public.crm_privacy_requests WHERE lead_id=_lead_id AND workspace_id=_workspace_id;
 DELETE FROM public.crm_leads WHERE id=_lead_id AND workspace_id=_workspace_id;
 DELETE FROM public.crm_audit_events WHERE workspace_id=_workspace_id AND (record_id=_lead_id OR before_data->>'lead_id'=_lead_id::text OR after_data->>'lead_id'=_lead_id::text);
END; $$;
REVOKE EXECUTE ON FUNCTION public.crm_erase_lead(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.crm_erase_lead(uuid,uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.crm_storage_workspace_access(_name text,_edit boolean) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _workspace uuid; _property uuid;
BEGIN
 IF split_part(_name,'/',1) !~ '^[0-9a-f-]{36}$' OR split_part(_name,'/',2) !~ '^[0-9a-f-]{36}$' THEN RETURN false; END IF;
 _workspace:=split_part(_name,'/',1)::uuid; _property:=split_part(_name,'/',2)::uuid;
 RETURN EXISTS(SELECT 1 FROM public.crm_properties WHERE id=_property AND workspace_id=_workspace) AND CASE WHEN _edit THEN public.crm_workspace_can_edit(_workspace) ELSE public.crm_workspace_can_access(_workspace) END;
END; $$;
REVOKE EXECUTE ON FUNCTION public.crm_storage_workspace_access(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.crm_storage_workspace_access(text,boolean) TO authenticated;
CREATE POLICY crm_property_objects_select ON storage.objects FOR SELECT TO authenticated USING(bucket_id='crm-property-files' AND public.crm_storage_workspace_access(name,false));
CREATE POLICY crm_property_objects_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='crm-property-files' AND public.crm_storage_workspace_access(name,true));
CREATE POLICY crm_property_objects_update ON storage.objects FOR UPDATE TO authenticated USING(bucket_id='crm-property-files' AND public.crm_storage_workspace_access(name,true)) WITH CHECK(bucket_id='crm-property-files' AND public.crm_storage_workspace_access(name,true));
CREATE POLICY crm_property_objects_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='crm-property-files' AND public.crm_storage_workspace_access(name,true));
