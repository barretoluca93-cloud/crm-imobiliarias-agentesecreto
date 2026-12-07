ALTER TABLE public.crm_workspaces ADD COLUMN distribution_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.crm_workspaces ADD COLUMN assignment_cursor integer NOT NULL DEFAULT 0;
ALTER TABLE public.crm_workspaces ADD COLUMN retention_months integer NOT NULL DEFAULT 2;
CREATE TABLE public.crm_properties (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, code text NOT NULL, title text NOT NULL, property_type text NOT NULL DEFAULT 'Apartamento', purpose text NOT NULL DEFAULT 'Venda', sale_price numeric NOT NULL DEFAULT 0, rental_price numeric NOT NULL DEFAULT 0, address text NOT NULL DEFAULT '', neighborhood text NOT NULL DEFAULT '', city text NOT NULL DEFAULT '', state text NOT NULL DEFAULT '', postal_code text NOT NULL DEFAULT '', latitude numeric, longitude numeric, bedrooms integer NOT NULL DEFAULT 0, suites integer NOT NULL DEFAULT 0, bathrooms integer NOT NULL DEFAULT 0, parking_spaces integer NOT NULL DEFAULT 0, area numeric NOT NULL DEFAULT 0, features text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'Disponível', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(workspace_id,code), CHECK(sale_price >= 0 AND rental_price >= 0 AND area >= 0 AND bedrooms >= 0 AND suites >= 0 AND bathrooms >= 0 AND parking_spaces >= 0), CHECK(status IN ('Disponível','Reservado','Vendido','Alugado')));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_properties TO authenticated; GRANT ALL ON public.crm_properties TO service_role;
ALTER TABLE public.crm_properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY properties_read ON public.crm_properties FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY properties_insert ON public.crm_properties FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY properties_update ON public.crm_properties FOR UPDATE TO authenticated USING(public.crm_workspace_can_edit(workspace_id)) WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY properties_delete ON public.crm_properties FOR DELETE TO authenticated USING(public.crm_workspace_can_edit(workspace_id));
CREATE INDEX properties_workspace_idx ON public.crm_properties(workspace_id,created_at DESC);
CREATE TABLE public.crm_brokers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, name text NOT NULL, email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', creci text NOT NULL DEFAULT '', job_title text NOT NULL DEFAULT 'Corretor', user_id uuid, active boolean NOT NULL DEFAULT true, auto_assign boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_brokers TO authenticated; GRANT ALL ON public.crm_brokers TO service_role;
ALTER TABLE public.crm_brokers ENABLE ROW LEVEL SECURITY;
CREATE POLICY brokers_read ON public.crm_brokers FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY brokers_insert ON public.crm_brokers FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY brokers_update ON public.crm_brokers FOR UPDATE TO authenticated USING(public.crm_workspace_is_owner(workspace_id)) WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY brokers_delete ON public.crm_brokers FOR DELETE TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX brokers_workspace_idx ON public.crm_brokers(workspace_id,created_at DESC); CREATE INDEX brokers_user_idx ON public.crm_brokers(user_id);
CREATE TABLE public.crm_pipelines (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, name text NOT NULL, purpose text NOT NULL, stages jsonb NOT NULL DEFAULT '["Novo lead","Primeiro contato","Qualificado","Imóveis apresentados","Visita agendada","Visita realizada","Proposta enviada","Documentação","Fechado","Perdido"]', won_stage text NOT NULL DEFAULT 'Fechado', lost_stage text NOT NULL DEFAULT 'Perdido', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(workspace_id,name), CHECK(jsonb_typeof(stages) = 'array'));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_pipelines TO authenticated; GRANT ALL ON public.crm_pipelines TO service_role;
ALTER TABLE public.crm_pipelines ENABLE ROW LEVEL SECURITY;
CREATE POLICY pipelines_read ON public.crm_pipelines FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY pipelines_insert ON public.crm_pipelines FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY pipelines_update ON public.crm_pipelines FOR UPDATE TO authenticated USING(public.crm_workspace_can_edit(workspace_id)) WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY pipelines_delete ON public.crm_pipelines FOR DELETE TO authenticated USING(public.crm_workspace_can_edit(workspace_id));
CREATE INDEX pipelines_workspace_idx ON public.crm_pipelines(workspace_id,created_at DESC);
ALTER TABLE public.crm_leads ADD COLUMN property_id uuid REFERENCES public.crm_properties(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD COLUMN broker_id uuid REFERENCES public.crm_brokers(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD COLUMN pipeline_id uuid REFERENCES public.crm_pipelines(id) ON DELETE SET NULL;
ALTER TABLE public.crm_leads ADD COLUMN first_contact_at timestamptz;
CREATE INDEX leads_property_idx ON public.crm_leads(property_id); CREATE INDEX leads_broker_idx ON public.crm_leads(broker_id); CREATE INDEX leads_pipeline_idx ON public.crm_leads(pipeline_id);
CREATE INDEX leads_phone_idx ON public.crm_leads(workspace_id,(regexp_replace(whatsapp,'[^0-9]','','g'))); CREATE INDEX leads_email_idx ON public.crm_leads(workspace_id,lower(email));
CREATE TABLE public.crm_activities (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, lead_id uuid REFERENCES public.crm_leads(id) ON DELETE SET NULL, property_id uuid REFERENCES public.crm_properties(id) ON DELETE SET NULL, broker_id uuid REFERENCES public.crm_brokers(id) ON DELETE SET NULL, title text NOT NULL, activity_type text NOT NULL DEFAULT 'Tarefa', starts_at timestamptz NOT NULL, ends_at timestamptz, status text NOT NULL DEFAULT 'Pendente', notes text NOT NULL DEFAULT '', completed_at timestamptz, google_event_id text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(ends_at IS NULL OR ends_at > starts_at), CHECK(status IN ('Pendente','Concluída','Cancelada')));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_activities TO authenticated; GRANT ALL ON public.crm_activities TO service_role;
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY activities_read ON public.crm_activities FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY activities_insert ON public.crm_activities FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY activities_update ON public.crm_activities FOR UPDATE TO authenticated USING(public.crm_workspace_can_edit(workspace_id)) WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY activities_delete ON public.crm_activities FOR DELETE TO authenticated USING(public.crm_workspace_can_edit(workspace_id));
CREATE INDEX activities_workspace_idx ON public.crm_activities(workspace_id,starts_at); CREATE INDEX activities_lead_idx ON public.crm_activities(lead_id); CREATE INDEX activities_property_idx ON public.crm_activities(property_id); CREATE INDEX activities_broker_idx ON public.crm_activities(broker_id);
CREATE TABLE public.crm_proposals (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, lead_id uuid NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE, property_id uuid NOT NULL REFERENCES public.crm_properties(id), broker_id uuid REFERENCES public.crm_brokers(id) ON DELETE SET NULL, title text NOT NULL, offered_value numeric NOT NULL, payment_terms text NOT NULL DEFAULT '', valid_until date NOT NULL, status text NOT NULL DEFAULT 'Rascunho', decision_notes text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(offered_value >= 0), CHECK(status IN ('Rascunho','Enviada','Em negociação','Aprovada','Recusada','Expirada')));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_proposals TO authenticated; GRANT ALL ON public.crm_proposals TO service_role;
ALTER TABLE public.crm_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY proposals_read ON public.crm_proposals FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY proposals_insert ON public.crm_proposals FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY proposals_update ON public.crm_proposals FOR UPDATE TO authenticated USING(public.crm_workspace_can_edit(workspace_id)) WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY proposals_delete ON public.crm_proposals FOR DELETE TO authenticated USING(public.crm_workspace_can_edit(workspace_id));
CREATE INDEX proposals_workspace_idx ON public.crm_proposals(workspace_id,created_at DESC); CREATE INDEX proposals_lead_idx ON public.crm_proposals(lead_id); CREATE INDEX proposals_property_idx ON public.crm_proposals(property_id); CREATE INDEX proposals_broker_idx ON public.crm_proposals(broker_id);
CREATE TABLE public.crm_goals (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, broker_id uuid REFERENCES public.crm_brokers(id) ON DELETE CASCADE, title text NOT NULL, metric text NOT NULL DEFAULT 'Vendas', target numeric NOT NULL, starts_on date NOT NULL, ends_on date NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(target > 0 AND ends_on >= starts_on));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_goals TO authenticated; GRANT ALL ON public.crm_goals TO service_role;
ALTER TABLE public.crm_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY goals_read ON public.crm_goals FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY goals_insert ON public.crm_goals FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY goals_update ON public.crm_goals FOR UPDATE TO authenticated USING(public.crm_workspace_is_owner(workspace_id)) WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY goals_delete ON public.crm_goals FOR DELETE TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX goals_workspace_idx ON public.crm_goals(workspace_id,created_at DESC); CREATE INDEX goals_broker_idx ON public.crm_goals(broker_id);
CREATE TABLE public.crm_consents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, lead_id uuid NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE, purpose text NOT NULL, legal_basis text NOT NULL DEFAULT 'Consentimento', status text NOT NULL DEFAULT 'Concedido', evidence text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(status IN ('Concedido','Revogado')));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_consents TO authenticated; GRANT ALL ON public.crm_consents TO service_role;
ALTER TABLE public.crm_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY consents_read ON public.crm_consents FOR SELECT TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY consents_insert ON public.crm_consents FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY consents_update ON public.crm_consents FOR UPDATE TO authenticated USING(public.crm_workspace_is_owner(workspace_id)) WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY consents_delete ON public.crm_consents FOR DELETE TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX consents_workspace_idx ON public.crm_consents(workspace_id,created_at DESC); CREATE INDEX consents_lead_idx ON public.crm_consents(lead_id);
CREATE TABLE public.crm_privacy_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, lead_id uuid REFERENCES public.crm_leads(id) ON DELETE SET NULL, request_type text NOT NULL, status text NOT NULL DEFAULT 'Pendente', details text NOT NULL DEFAULT '', resolution text NOT NULL DEFAULT '', received_on date NOT NULL DEFAULT CURRENT_DATE, due_on date, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_privacy_requests TO authenticated; GRANT ALL ON public.crm_privacy_requests TO service_role;
ALTER TABLE public.crm_privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_read ON public.crm_privacy_requests FOR SELECT TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY privacy_insert ON public.crm_privacy_requests FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY privacy_update ON public.crm_privacy_requests FOR UPDATE TO authenticated USING(public.crm_workspace_is_owner(workspace_id)) WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY privacy_delete ON public.crm_privacy_requests FOR DELETE TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX privacy_workspace_idx ON public.crm_privacy_requests(workspace_id,created_at DESC); CREATE INDEX privacy_lead_idx ON public.crm_privacy_requests(lead_id);
CREATE TABLE public.crm_property_files (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, property_id uuid NOT NULL REFERENCES public.crm_properties(id) ON DELETE CASCADE, name text NOT NULL, storage_path text NOT NULL UNIQUE, mime_type text NOT NULL, size_bytes bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_property_files TO authenticated; GRANT ALL ON public.crm_property_files TO service_role;
ALTER TABLE public.crm_property_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY files_read ON public.crm_property_files FOR SELECT TO authenticated USING(public.crm_workspace_can_access(workspace_id));
CREATE POLICY files_insert ON public.crm_property_files FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY files_update ON public.crm_property_files FOR UPDATE TO authenticated USING(public.crm_workspace_can_edit(workspace_id)) WITH CHECK(public.crm_workspace_can_edit(workspace_id));
CREATE POLICY files_delete ON public.crm_property_files FOR DELETE TO authenticated USING(public.crm_workspace_can_edit(workspace_id));
CREATE INDEX files_workspace_idx ON public.crm_property_files(workspace_id,created_at DESC); CREATE INDEX files_property_idx ON public.crm_property_files(property_id);
CREATE TABLE public.crm_audit_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, entity text NOT NULL, record_id uuid NOT NULL, operation text NOT NULL, actor_user_id uuid, before_data jsonb, after_data jsonb, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.crm_audit_events TO authenticated; GRANT ALL ON public.crm_audit_events TO service_role;
ALTER TABLE public.crm_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_read ON public.crm_audit_events FOR SELECT TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX audit_workspace_idx ON public.crm_audit_events(workspace_id,created_at DESC); CREATE INDEX audit_record_idx ON public.crm_audit_events(record_id); CREATE INDEX audit_actor_idx ON public.crm_audit_events(actor_user_id);
CREATE TABLE public.crm_webhook_endpoints (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, name text NOT NULL, url text NOT NULL, events text[] NOT NULL DEFAULT ARRAY['lead.created','lead.updated'], active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_webhook_endpoints TO authenticated; GRANT ALL ON public.crm_webhook_endpoints TO service_role;
ALTER TABLE public.crm_webhook_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhooks_read ON public.crm_webhook_endpoints FOR SELECT TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY webhooks_insert ON public.crm_webhook_endpoints FOR INSERT TO authenticated WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY webhooks_update ON public.crm_webhook_endpoints FOR UPDATE TO authenticated USING(public.crm_workspace_is_owner(workspace_id)) WITH CHECK(public.crm_workspace_is_owner(workspace_id));
CREATE POLICY webhooks_delete ON public.crm_webhook_endpoints FOR DELETE TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX webhooks_workspace_idx ON public.crm_webhook_endpoints(workspace_id,created_at DESC);
CREATE TABLE public.crm_webhook_secrets (endpoint_id uuid PRIMARY KEY REFERENCES public.crm_webhook_endpoints(id) ON DELETE CASCADE, signing_secret text NOT NULL);
GRANT ALL ON public.crm_webhook_secrets TO service_role; ALTER TABLE public.crm_webhook_secrets ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.crm_webhook_deliveries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE, endpoint_id uuid NOT NULL REFERENCES public.crm_webhook_endpoints(id) ON DELETE CASCADE, payload jsonb NOT NULL, status text NOT NULL DEFAULT 'Pendente', attempts integer NOT NULL DEFAULT 0, response_status integer, error_message text, next_attempt_at timestamptz NOT NULL DEFAULT now(), workflow_run_id text, created_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz);
GRANT SELECT ON public.crm_webhook_deliveries TO authenticated; GRANT ALL ON public.crm_webhook_deliveries TO service_role;
ALTER TABLE public.crm_webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY deliveries_read ON public.crm_webhook_deliveries FOR SELECT TO authenticated USING(public.crm_workspace_is_owner(workspace_id));
CREATE INDEX deliveries_workspace_idx ON public.crm_webhook_deliveries(workspace_id,created_at DESC); CREATE INDEX deliveries_endpoint_idx ON public.crm_webhook_deliveries(endpoint_id); CREATE INDEX deliveries_pending_idx ON public.crm_webhook_deliveries(status,next_attempt_at);
CREATE OR REPLACE FUNCTION public.crm_validate_relations() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _key text; _table text; _id uuid; _workspace uuid; _row jsonb;
BEGIN
 _row := to_jsonb(NEW);
 FOR _key,_table IN SELECT * FROM (VALUES ('property_id','crm_properties'),('broker_id','crm_brokers'),('pipeline_id','crm_pipelines'),('lead_id','crm_leads')) AS x(k,t) LOOP
  _id := NULLIF(_row->>_key,'')::uuid;
  IF _id IS NOT NULL THEN
   EXECUTE format('SELECT workspace_id FROM public.%I WHERE id = $1',_table) INTO _workspace USING _id;
   IF _workspace IS DISTINCT FROM NEW.workspace_id THEN RAISE EXCEPTION 'O relacionamento deve pertencer ao mesmo empreendimento'; END IF;
  END IF;
 END LOOP;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.crm_lead_commercial_rules() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pipeline public.crm_pipelines; _brokers uuid[]; _cursor integer; _name text;
BEGIN
 IF TG_OP = 'INSERT' OR NEW.etapa_funil IS DISTINCT FROM OLD.etapa_funil OR NEW.pipeline_id IS DISTINCT FROM OLD.pipeline_id THEN
  IF NEW.pipeline_id IS NOT NULL THEN
   SELECT * INTO _pipeline FROM public.crm_pipelines WHERE id = NEW.pipeline_id AND workspace_id = NEW.workspace_id;
   IF _pipeline.id IS NULL OR NOT (_pipeline.stages ? NEW.etapa_funil) THEN RAISE EXCEPTION 'Etapa inválida para este funil'; END IF;
  END IF;
  IF (lower(NEW.etapa_funil) = 'perdido' OR NEW.etapa_funil = _pipeline.lost_stage) AND trim(NEW.motivo_perda_pausa) = '' THEN RAISE EXCEPTION 'Informe o motivo da perda'; END IF;
 END IF;
 IF TG_OP = 'INSERT' AND NEW.broker_id IS NULL AND trim(NEW.responsavel) = '' THEN
  SELECT assignment_cursor INTO _cursor FROM public.crm_workspaces WHERE id = NEW.workspace_id AND distribution_enabled FOR UPDATE;
  IF FOUND THEN
   SELECT array_agg(id ORDER BY created_at,id) INTO _brokers FROM public.crm_brokers WHERE workspace_id = NEW.workspace_id AND active AND auto_assign;
   IF array_length(_brokers,1) > 0 THEN
    NEW.broker_id := _brokers[(_cursor % array_length(_brokers,1))+1];
    UPDATE public.crm_workspaces SET assignment_cursor = assignment_cursor + 1 WHERE id = NEW.workspace_id;
   END IF;
  END IF;
 END IF;
 IF NEW.broker_id IS NOT NULL THEN
  SELECT name INTO _name FROM public.crm_brokers WHERE id = NEW.broker_id AND workspace_id = NEW.workspace_id;
  IF _name IS NOT NULL THEN NEW.responsavel := _name; END IF;
 END IF;
 IF NEW.first_contact_at IS NULL AND NEW.etapa_funil <> 'Novo lead' THEN NEW.first_contact_at := now(); END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.crm_record_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _before jsonb; _after jsonb; _row jsonb; _id uuid; _workspace uuid; _event text; _audit uuid;
BEGIN
 IF TG_OP <> 'INSERT' THEN _before := to_jsonb(OLD); END IF;
 IF TG_OP <> 'DELETE' THEN _after := to_jsonb(NEW); END IF;
 IF TG_OP = 'UPDATE' AND (_before - 'updated_at') = (_after - 'updated_at') THEN RETURN NEW; END IF;
 _row := COALESCE(_after,_before); _id := (_row->>'id')::uuid; _workspace := (_row->>'workspace_id')::uuid;
 INSERT INTO public.crm_audit_events(workspace_id,entity,record_id,operation,actor_user_id,before_data,after_data) VALUES(_workspace,TG_TABLE_NAME,_id,TG_OP,auth.uid(),_before,_after) RETURNING id INTO _audit;
 _event := CASE TG_TABLE_NAME WHEN 'crm_leads' THEN 'lead' WHEN 'crm_properties' THEN 'property' WHEN 'crm_proposals' THEN 'proposal' WHEN 'crm_activities' THEN 'activity' ELSE NULL END;
 IF _event IS NOT NULL THEN
  _event := _event || CASE TG_OP WHEN 'INSERT' THEN '.created' WHEN 'UPDATE' THEN '.updated' ELSE '.deleted' END;
  INSERT INTO public.crm_webhook_deliveries(workspace_id,endpoint_id,payload)
  SELECT _workspace,e.id,jsonb_build_object('event_id',_audit,'event',_event,'workspace_id',_workspace,'record_id',_id,'occurred_at',now()) FROM public.crm_webhook_endpoints e WHERE e.workspace_id = _workspace AND e.active AND _event = ANY(e.events);
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.crm_initialize_pipelines() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.crm_pipelines(workspace_id,name,purpose) VALUES (NEW.id,'Venda','Venda'),(NEW.id,'Locação','Locação'),(NEW.id,'Captação','Captação'); RETURN NEW;
END; $$;
INSERT INTO public.crm_pipelines(workspace_id,name,purpose) SELECT w.id,p.name,p.name FROM public.crm_workspaces w CROSS JOIN (VALUES('Venda'),('Locação'),('Captação')) p(name);
CREATE TRIGGER crm_init_pipelines AFTER INSERT ON public.crm_workspaces FOR EACH ROW EXECUTE FUNCTION public.crm_initialize_pipelines();
CREATE TRIGGER crm_lead_rules BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_lead_commercial_rules();
CREATE TRIGGER crm_lead_relations BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_validate_relations();
CREATE TRIGGER crm_lead_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();
DO $$ DECLARE _t text; BEGIN
 FOREACH _t IN ARRAY ARRAY['crm_properties','crm_brokers','crm_pipelines','crm_activities','crm_proposals','crm_goals','crm_consents','crm_privacy_requests'] LOOP
  EXECUTE format('CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',_t);
  EXECUTE format('CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit()',_t);
 END LOOP;
 FOREACH _t IN ARRAY ARRAY['crm_activities','crm_proposals','crm_goals','crm_consents','crm_privacy_requests','crm_property_files'] LOOP
  EXECUTE format('CREATE TRIGGER validate_relations BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.crm_validate_relations()',_t);
 END LOOP;
END; $$;
REVOKE EXECUTE ON FUNCTION public.crm_lead_commercial_rules(), public.crm_record_audit(), public.crm_initialize_pipelines() FROM PUBLIC,anon,authenticated;
