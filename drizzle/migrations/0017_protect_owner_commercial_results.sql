CREATE OR REPLACE FUNCTION public.crm_guard_commercial_results() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _workspace uuid; _new_won boolean := false; _old_won boolean := false; _new_stage text; _old_stage text; _protected boolean := false; _message text;
BEGIN
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND coalesce(auth.role(),'') NOT IN ('authenticated','anon') AND session_user IN ('postgres','supabase_admin')) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN _workspace := OLD.workspace_id; ELSE _workspace := NEW.workspace_id; END IF;
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM public.crm_workspaces WHERE id = _workspace) THEN RETURN OLD; END IF;
  IF coalesce(public.crm_workspace_is_owner(_workspace),false) AND (TG_OP <> 'UPDATE' OR coalesce(public.crm_workspace_is_owner(OLD.workspace_id),false)) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'crm_leads' THEN
    IF TG_OP <> 'DELETE' THEN
      SELECT won_stage INTO _new_stage FROM public.crm_pipelines WHERE id=NEW.pipeline_id AND workspace_id=NEW.workspace_id;
      _new_won := NEW.etapa_funil = coalesce(_new_stage,'Venda concluída');
    END IF;
    IF TG_OP <> 'INSERT' THEN
      SELECT won_stage INTO _old_stage FROM public.crm_pipelines WHERE id=OLD.pipeline_id AND workspace_id=OLD.workspace_id;
      _old_won := OLD.etapa_funil = coalesce(_old_stage,'Venda concluída');
    END IF;
    IF TG_OP = 'INSERT' THEN _protected := _new_won OR NEW.valor_proposta IS NOT NULL OR NEW.closed_at IS NOT NULL;
    ELSIF TG_OP = 'UPDATE' THEN _protected := _new_won OR _old_won OR NEW.valor_proposta IS DISTINCT FROM OLD.valor_proposta OR NEW.closed_at IS DISTINCT FROM OLD.closed_at;
    ELSE _protected := _old_won; END IF;
    _message := 'Somente Proprietários podem alterar valores de propostas ou vendas concluídas.';
  ELSIF TG_TABLE_NAME = 'crm_activities' THEN
    IF TG_OP <> 'DELETE' THEN _protected := NEW.activity_type='Visita' AND NEW.status='Concluída'; END IF;
    IF TG_OP <> 'INSERT' THEN _protected := _protected OR (OLD.activity_type='Visita' AND OLD.status='Concluída'); END IF;
    _message := 'Somente Proprietários podem registrar ou alterar visitas concluídas.';
  ELSIF TG_TABLE_NAME = 'crm_pipelines' THEN
    IF TG_OP = 'UPDATE' THEN _protected := NEW.won_stage IS DISTINCT FROM OLD.won_stage OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id;
    ELSE _protected := true; END IF;
    _message := 'Somente Proprietários podem criar ou excluir funis ou alterar a etapa de ganho.';
  END IF;
  IF _protected THEN RAISE EXCEPTION '%', _message USING ERRCODE='42501'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_guard_commercial_results() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER zz_guard_lead_results BEFORE INSERT OR UPDATE OR DELETE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_guard_commercial_results();
CREATE TRIGGER zz_guard_visit_results BEFORE INSERT OR UPDATE OR DELETE ON public.crm_activities FOR EACH ROW EXECUTE FUNCTION public.crm_guard_commercial_results();
CREATE TRIGGER zz_guard_pipeline_results BEFORE INSERT OR UPDATE OR DELETE ON public.crm_pipelines FOR EACH ROW EXECUTE FUNCTION public.crm_guard_commercial_results();