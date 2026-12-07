CREATE OR REPLACE FUNCTION public.crm_lead_commercial_rules() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _pipeline public.crm_pipelines; _brokers uuid[]; _cursor integer; _name text;
BEGIN
 IF TG_OP = 'INSERT' OR NEW.etapa_funil IS DISTINCT FROM OLD.etapa_funil OR NEW.pipeline_id IS DISTINCT FROM OLD.pipeline_id OR NEW.motivo_perda_pausa IS DISTINCT FROM OLD.motivo_perda_pausa THEN
  IF NEW.pipeline_id IS NOT NULL THEN
   SELECT * INTO _pipeline FROM public.crm_pipelines WHERE id = NEW.pipeline_id AND workspace_id = NEW.workspace_id;
   IF _pipeline.id IS NULL OR NOT (_pipeline.stages ? NEW.etapa_funil) THEN RAISE EXCEPTION 'Etapa inválida para este funil'; END IF;
  END IF;
  IF (lower(NEW.etapa_funil) = 'perdido' OR NEW.etapa_funil = _pipeline.lost_stage) AND trim(COALESCE(NEW.motivo_perda_pausa,'')) = '' THEN RAISE EXCEPTION 'Informe o motivo da perda'; END IF;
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