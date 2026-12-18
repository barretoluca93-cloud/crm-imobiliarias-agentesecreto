CREATE TABLE public.crm_agent_conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id uuid NOT NULL REFERENCES public.crm_workspaces(id) ON DELETE CASCADE,
 lead_id uuid NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
 agent_name text NOT NULL CHECK (length(agent_name) BETWEEN 1 AND 120),
 external_id text CHECK (length(external_id) BETWEEN 1 AND 200),
 occurred_at timestamptz NOT NULL DEFAULT now(),
 channel text NOT NULL DEFAULT '' CHECK (length(channel)<=100),
 conversation text NOT NULL CHECK (length(conversation) BETWEEN 1 AND 100000),
 summary text NOT NULL DEFAULT '' CHECK (length(summary)<=5000),
 initial_sentiment text NOT NULL DEFAULT 'Não informado' CHECK (length(initial_sentiment) BETWEEN 1 AND 100),
 final_sentiment text NOT NULL DEFAULT 'Não informado' CHECK (length(final_sentiment) BETWEEN 1 AND 100),
 improvement_tips text NOT NULL DEFAULT '' CHECK (length(improvement_tips)<=10000),
 resolution text NOT NULL DEFAULT '' CHECK (length(resolution)<=5000),
 status text NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente','Resolvida','Encaminhada')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(workspace_id,external_id)
);
CREATE INDEX crm_agent_conversations_workspace_date_idx ON public.crm_agent_conversations(workspace_id,occurred_at DESC,id);
CREATE INDEX crm_agent_conversations_lead_idx ON public.crm_agent_conversations(lead_id);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.crm_agent_conversations TO authenticated;
GRANT ALL ON public.crm_agent_conversations TO service_role;
ALTER TABLE public.crm_agent_conversations ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.crm_agent_reports_allowed(_workspace_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE((SELECT public.crm_account_plan(w.owner_id) IN ('agente','comando') FROM public.crm_workspaces w WHERE w.id=_workspace_id AND (auth.role()='service_role' OR public.crm_workspace_can_access(w.id))),false);
$$;
REVOKE ALL ON FUNCTION public.crm_agent_reports_allowed(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.crm_agent_reports_allowed(uuid) TO authenticated,service_role;
CREATE POLICY agent_conversations_read ON public.crm_agent_conversations FOR SELECT TO authenticated USING (public.crm_workspace_can_access(workspace_id) AND public.crm_agent_reports_allowed(workspace_id));
CREATE POLICY agent_conversations_insert ON public.crm_agent_conversations FOR INSERT TO authenticated WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND public.crm_agent_reports_allowed(workspace_id));
CREATE POLICY agent_conversations_update ON public.crm_agent_conversations FOR UPDATE TO authenticated USING (public.crm_workspace_can_edit(workspace_id) AND public.crm_agent_reports_allowed(workspace_id)) WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND public.crm_agent_reports_allowed(workspace_id));
CREATE POLICY agent_conversations_delete ON public.crm_agent_conversations FOR DELETE TO authenticated USING (public.crm_workspace_is_owner(workspace_id));
CREATE FUNCTION public.crm_guard_agent_conversation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.id IS DISTINCT FROM OLD.id) THEN RAISE EXCEPTION 'Não é permitido mover uma conversa entre empreendimentos' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.crm_leads WHERE id=NEW.lead_id AND workspace_id=NEW.workspace_id) THEN RAISE EXCEPTION 'O lead deve pertencer ao mesmo empreendimento' USING ERRCODE='23514'; END IF;
 IF NOT public.crm_agent_reports_allowed(NEW.workspace_id) THEN RAISE EXCEPTION 'Relatórios não disponíveis neste plano' USING ERRCODE='42501'; END IF;
 NEW.updated_at=now(); RETURN NEW;
END; $$;
CREATE TRIGGER guard_agent_conversation BEFORE INSERT OR UPDATE ON public.crm_agent_conversations FOR EACH ROW EXECUTE FUNCTION public.crm_guard_agent_conversation();
CREATE TRIGGER record_audit AFTER INSERT OR UPDATE OR DELETE ON public.crm_agent_conversations FOR EACH ROW EXECUTE FUNCTION public.crm_record_audit();