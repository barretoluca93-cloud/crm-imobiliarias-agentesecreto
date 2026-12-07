ALTER TABLE public.crm_leads ADD COLUMN closed_at timestamptz;
CREATE OR REPLACE FUNCTION public.crm_activity_completion() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.status='Concluída' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN NEW.completed_at:=now(); END IF; RETURN NEW; END; $$;
CREATE TRIGGER activity_completion BEFORE INSERT OR UPDATE ON public.crm_activities FOR EACH ROW EXECUTE FUNCTION public.crm_activity_completion();
CREATE OR REPLACE FUNCTION public.crm_activity_contact() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.lead_id IS NOT NULL AND NEW.status='Concluída' AND NEW.activity_type IN ('Visita','Reunião','Ligação','Mensagem','E-mail') THEN
  UPDATE public.crm_leads SET ultimo_contato=GREATEST(ultimo_contato,NEW.starts_at::date),first_contact_at=COALESCE(first_contact_at,NEW.starts_at) WHERE id=NEW.lead_id AND workspace_id=NEW.workspace_id;
 END IF; RETURN NEW; END; $$;
CREATE TRIGGER activity_contact AFTER INSERT OR UPDATE ON public.crm_activities FOR EACH ROW EXECUTE FUNCTION public.crm_activity_contact();
CREATE OR REPLACE FUNCTION public.crm_proposal_lead_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.status IN ('Enviada','Em negociação','Aprovada','Recusada') THEN UPDATE public.crm_leads SET proposta_enviada='Sim',valor_proposta=NEW.offered_value WHERE id=NEW.lead_id AND workspace_id=NEW.workspace_id; END IF; RETURN NEW; END; $$;
CREATE TRIGGER proposal_lead_update AFTER INSERT OR UPDATE ON public.crm_proposals FOR EACH ROW EXECUTE FUNCTION public.crm_proposal_lead_update();
CREATE OR REPLACE FUNCTION public.crm_close_timestamp() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE _won text; BEGIN
 SELECT won_stage INTO _won FROM public.crm_pipelines WHERE id=NEW.pipeline_id AND workspace_id=NEW.workspace_id;
 IF NEW.etapa_funil=COALESCE(_won,'Venda concluída') AND (TG_OP='INSERT' OR NEW.etapa_funil IS DISTINCT FROM OLD.etapa_funil) THEN NEW.closed_at:=now(); END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER close_timestamp BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_close_timestamp();
CREATE OR REPLACE FUNCTION public.crm_validate_file_path() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF split_part(NEW.storage_path,'/',1)<>NEW.workspace_id::text OR split_part(NEW.storage_path,'/',2)<>NEW.property_id::text OR array_length(string_to_array(NEW.storage_path,'/'),1)<>3 THEN RAISE EXCEPTION 'Arquivo fora do empreendimento ou imóvel'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER validate_file_path BEFORE INSERT OR UPDATE ON public.crm_property_files FOR EACH ROW EXECUTE FUNCTION public.crm_validate_file_path();
REVOKE EXECUTE ON FUNCTION public.crm_activity_contact(),public.crm_proposal_lead_update() FROM PUBLIC,anon,authenticated;