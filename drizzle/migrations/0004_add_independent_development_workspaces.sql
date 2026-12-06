CREATE TABLE public.crm_workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX crm_workspaces_owner_idx ON public.crm_workspaces (owner_id, created_at ASC);
GRANT SELECT, INSERT, UPDATE ON public.crm_workspaces TO authenticated;
GRANT ALL ON public.crm_workspaces TO service_role;
ALTER TABLE public.crm_workspaces ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.crm_leads ADD COLUMN workspace_id UUID;
ALTER TABLE public.crm_lead_columns ADD COLUMN workspace_id UUID;
ALTER TABLE public.crm_list_options ADD COLUMN workspace_id UUID;
ALTER TABLE public.crm_context_items ADD COLUMN workspace_id UUID;
ALTER TABLE public.crm_api_keys ADD COLUMN workspace_id UUID;
ALTER TABLE public.crm_workspace_members ADD COLUMN workspace_id UUID;

INSERT INTO public.crm_workspaces (owner_id, name)
SELECT u.id, COALESCE(
  NULLIF((SELECT c.value FROM public.crm_context_items c WHERE c.owner_id = u.id AND c.field_key = 'nome' LIMIT 1), ''),
  'SkyTower Jacaré'
)
FROM auth.users u;

UPDATE public.crm_leads t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_lead_columns t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_list_options t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_context_items t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_api_keys t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;
UPDATE public.crm_workspace_members t SET workspace_id = w.id FROM public.crm_workspaces w WHERE w.owner_id = t.owner_id AND t.workspace_id IS NULL;

CREATE INDEX crm_leads_workspace_seq_idx ON public.crm_leads (workspace_id, seq_num DESC);
CREATE INDEX crm_lead_columns_workspace_sort_idx ON public.crm_lead_columns (workspace_id, sort_order, created_at);
CREATE INDEX crm_list_options_workspace_cat_idx ON public.crm_list_options (workspace_id, category, sort_order);
CREATE INDEX crm_context_items_workspace_sort_idx ON public.crm_context_items (workspace_id, sort_order);
CREATE INDEX crm_api_keys_workspace_created_idx ON public.crm_api_keys (workspace_id, created_at DESC);
CREATE INDEX crm_workspace_members_workspace_idx ON public.crm_workspace_members (workspace_id, invited_at DESC);

ALTER TABLE public.crm_leads DROP CONSTRAINT crm_leads_owner_id_seq_num_key;
ALTER TABLE public.crm_leads ADD CONSTRAINT crm_leads_workspace_id_seq_num_key UNIQUE (workspace_id, seq_num);
ALTER TABLE public.crm_list_options DROP CONSTRAINT crm_list_options_owner_id_category_label_key;
ALTER TABLE public.crm_list_options ADD CONSTRAINT crm_list_options_workspace_category_label_key UNIQUE (workspace_id, category, label);
ALTER TABLE public.crm_context_items DROP CONSTRAINT crm_context_items_owner_id_field_key_key;
ALTER TABLE public.crm_context_items ADD CONSTRAINT crm_context_items_workspace_field_key_key UNIQUE (workspace_id, field_key);
ALTER TABLE public.crm_lead_columns DROP CONSTRAINT crm_lead_columns_owner_id_column_key_key;
ALTER TABLE public.crm_lead_columns ADD CONSTRAINT crm_lead_columns_workspace_column_key_key UNIQUE (workspace_id, column_key);

DROP INDEX public.crm_workspace_members_owner_email_idx;
DROP INDEX public.crm_workspace_members_active_user_idx;
CREATE UNIQUE INDEX crm_workspace_members_workspace_email_idx ON public.crm_workspace_members (workspace_id, lower(email));
CREATE UNIQUE INDEX crm_workspace_members_workspace_active_user_idx ON public.crm_workspace_members (workspace_id, user_id) WHERE status = 'active';

CREATE OR REPLACE FUNCTION public.crm_workspace_role(_workspace_id UUID)
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.crm_workspaces w WHERE w.id = _workspace_id AND w.owner_id = (select auth.uid())) THEN 'owner'
    ELSE (SELECT m.role FROM public.crm_workspace_members m WHERE m.workspace_id = _workspace_id AND m.user_id = (select auth.uid()) AND m.status = 'active' LIMIT 1)
  END;
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_can_access(_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.crm_workspace_role(_workspace_id) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_is_owner(_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.crm_workspace_role(_workspace_id) = 'owner';
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_can_edit(_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.crm_workspace_role(_workspace_id) IN ('owner', 'editor');
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_owner_id(_workspace_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT w.owner_id FROM public.crm_workspaces w
  WHERE w.id = _workspace_id AND public.crm_workspace_can_access(_workspace_id);
$$;

REVOKE ALL ON FUNCTION public.crm_workspace_role(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_can_access(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_is_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_can_edit(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.crm_workspace_owner_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_workspace_role(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_can_access(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_is_owner(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_can_edit(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.crm_workspace_owner_id(uuid) TO authenticated, service_role;

CREATE POLICY "Users can view accessible workspaces" ON public.crm_workspaces FOR SELECT TO authenticated
  USING (public.crm_workspace_can_access(id));
CREATE POLICY "Users can create own workspaces" ON public.crm_workspaces FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners can update workspaces" ON public.crm_workspaces FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(id));

DROP POLICY IF EXISTS "Owners and members can view workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can invite workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can update workspace users" ON public.crm_workspace_members;
DROP POLICY IF EXISTS "Owners can remove workspace users" ON public.crm_workspace_members;
CREATE POLICY "Owners and members can view workspace users" ON public.crm_workspace_members FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.crm_workspace_is_owner(workspace_id));
CREATE POLICY "Owners can invite workspace users" ON public.crm_workspace_members FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND owner_id = public.crm_workspace_owner_id(workspace_id)
    AND public.crm_workspace_is_owner(workspace_id)
    AND status = 'pending'
    AND user_id IS NULL
    AND lower(email) <> lower(COALESCE((select auth.jwt()) ->> 'email', ''))
  );
CREATE POLICY "Owners can update workspace users" ON public.crm_workspace_members FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));
CREATE POLICY "Owners can remove workspace users" ON public.crm_workspace_members FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));

DROP POLICY IF EXISTS "Workspace users can view leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Workspace editors can insert leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Workspace editors can update leads" ON public.crm_leads;
DROP POLICY IF EXISTS "Workspace editors can delete leads" ON public.crm_leads;
CREATE POLICY "Workspace users can view leads" ON public.crm_leads FOR SELECT TO authenticated
  USING (public.crm_workspace_can_access(workspace_id));
CREATE POLICY "Workspace editors can insert leads" ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can update leads" ON public.crm_leads FOR UPDATE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id))
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can delete leads" ON public.crm_leads FOR DELETE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id));

DROP POLICY IF EXISTS "Workspace users can select lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Workspace editors can insert lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Workspace editors can update lead columns" ON public.crm_lead_columns;
DROP POLICY IF EXISTS "Workspace editors can delete lead columns" ON public.crm_lead_columns;
CREATE POLICY "Workspace users can select lead columns" ON public.crm_lead_columns FOR SELECT TO authenticated
  USING (public.crm_workspace_can_access(workspace_id));
CREATE POLICY "Workspace editors can insert lead columns" ON public.crm_lead_columns FOR INSERT TO authenticated
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can update lead columns" ON public.crm_lead_columns FOR UPDATE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id))
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can delete lead columns" ON public.crm_lead_columns FOR DELETE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id));

DROP POLICY IF EXISTS "Workspace users can view list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Workspace editors can insert list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Workspace editors can update list options" ON public.crm_list_options;
DROP POLICY IF EXISTS "Workspace editors can delete list options" ON public.crm_list_options;
CREATE POLICY "Workspace users can view list options" ON public.crm_list_options FOR SELECT TO authenticated
  USING (public.crm_workspace_can_access(workspace_id));
CREATE POLICY "Workspace editors can insert list options" ON public.crm_list_options FOR INSERT TO authenticated
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can update list options" ON public.crm_list_options FOR UPDATE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id))
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can delete list options" ON public.crm_list_options FOR DELETE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id));

DROP POLICY IF EXISTS "Workspace users can view context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Workspace editors can insert context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Workspace editors can update context items" ON public.crm_context_items;
DROP POLICY IF EXISTS "Workspace editors can delete context items" ON public.crm_context_items;
CREATE POLICY "Workspace users can view context items" ON public.crm_context_items FOR SELECT TO authenticated
  USING (public.crm_workspace_can_access(workspace_id));
CREATE POLICY "Workspace editors can insert context items" ON public.crm_context_items FOR INSERT TO authenticated
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can update context items" ON public.crm_context_items FOR UPDATE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id))
  WITH CHECK (public.crm_workspace_can_edit(workspace_id) AND owner_id = public.crm_workspace_owner_id(workspace_id));
CREATE POLICY "Workspace editors can delete context items" ON public.crm_context_items FOR DELETE TO authenticated
  USING (public.crm_workspace_can_edit(workspace_id));

DROP POLICY IF EXISTS "Owners can view own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Owners can insert own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Owners can update own api keys" ON public.crm_api_keys;
DROP POLICY IF EXISTS "Owners can delete own api keys" ON public.crm_api_keys;
CREATE POLICY "Owners can view workspace api keys" ON public.crm_api_keys FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));
CREATE POLICY "Owners can insert workspace api keys" ON public.crm_api_keys FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));
CREATE POLICY "Owners can update workspace api keys" ON public.crm_api_keys FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));
CREATE POLICY "Owners can delete workspace api keys" ON public.crm_api_keys FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()) AND public.crm_workspace_is_owner(workspace_id));

CREATE OR REPLACE FUNCTION public.crm_assign_workspace_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
    RAISE EXCEPTION 'O empreendimento de um registro não pode ser alterado';
  END IF;
  IF NEW.workspace_id IS NULL THEN
    SELECT w.id INTO NEW.workspace_id FROM public.crm_workspaces w WHERE w.owner_id = NEW.owner_id ORDER BY w.created_at ASC LIMIT 1;
  END IF;
  IF NEW.workspace_id IS NULL THEN RAISE EXCEPTION 'Empreendimento não encontrado'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crm_00_leads_workspace BEFORE INSERT OR UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();
CREATE TRIGGER trg_crm_00_lead_columns_workspace BEFORE INSERT OR UPDATE ON public.crm_lead_columns FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();
CREATE TRIGGER trg_crm_00_list_options_workspace BEFORE INSERT OR UPDATE ON public.crm_list_options FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();
CREATE TRIGGER trg_crm_00_context_items_workspace BEFORE INSERT OR UPDATE ON public.crm_context_items FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();
CREATE TRIGGER trg_crm_00_api_keys_workspace BEFORE INSERT OR UPDATE ON public.crm_api_keys FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();
CREATE TRIGGER trg_crm_00_members_workspace BEFORE INSERT OR UPDATE ON public.crm_workspace_members FOR EACH ROW EXECUTE FUNCTION public.crm_assign_workspace_id();

CREATE OR REPLACE FUNCTION public.assign_crm_lead_seq_num()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.seq_num IS NULL OR NEW.seq_num <= 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('crm_leads_' || NEW.workspace_id::text));
    SELECT COALESCE(MAX(seq_num), 0) + 1 INTO NEW.seq_num FROM public.crm_leads WHERE workspace_id = NEW.workspace_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_crm_invitations_for_user(_user_id UUID, _email TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _user_id IS NULL OR _email IS NULL OR trim(_email) = '' THEN RETURN; END IF;
  UPDATE public.crm_workspace_members
    SET user_id = _user_id, status = 'active', joined_at = now()
    WHERE lower(email) = lower(trim(_email)) AND status = 'pending' AND user_id IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.initialize_crm_workspace_data(_workspace_id UUID, _owner_id UUID, _name TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE c record;
BEGIN
  FOR c IN SELECT * FROM jsonb_each('{"origem_lead":["WhatsApp","Instagram","Facebook","Portal imobiliário","Indicação","Site","Anúncio pago","Outro"],"interesse_principal":["Morar","Investir","Conhecendo opções","Ainda não definido"],"tipo_unidade":["Padrão - 64 m²","Garden - térreo","Ainda não definido"],"finalidade":["Moradia própria","Moradia com família","Investimento","Outro","Ainda não definido"],"faixa_renda":["Até R$ 5.000","R$ 5.001 a R$ 8.000","R$ 8.001 a R$ 10.000","Acima de R$ 10.000","Prefere não informar"],"forma_pagamento":["Financiamento","Financiamento + FGTS","Recursos próprios","A combinar","Ainda não definido"],"possui_fgts":["Sim","Não","Não informado"],"prazo_compra":["Imediato (até 30 dias)","1 a 3 meses","3 a 6 meses","Mais de 6 meses","Sem previsão"],"etapa_funil":["Novo lead","Primeiro contato realizado","Em qualificação","Apresentação do empreendimento","Visita agendada","Visita realizada","Proposta / negociação","Venda concluída","Perdido","Em nutrição"],"temperatura":["Quente","Morno","Frio"],"proxima_acao":["Enviar apresentação","Enviar informações de unidade","Responder dúvida","Fazer follow-up","Agendar visita","Confirmar visita","Realizar visita","Enviar proposta","Negociar","Aguardar retorno","Outro"],"visita_agendada":["Sim","Não"],"proposta_enviada":["Sim","Não"]}'::jsonb)
  LOOP
    INSERT INTO public.crm_list_options (workspace_id, owner_id, category, label, sort_order)
    SELECT _workspace_id, _owner_id, c.key, value, (ordinality-1)::integer FROM jsonb_array_elements_text(c.value) WITH ORDINALITY
    ON CONFLICT (workspace_id, category, label) DO NOTHING;
  END LOOP;
  INSERT INTO public.crm_context_items (workspace_id, owner_id, field_key, label, value, sort_order) VALUES
    (_workspace_id,_owner_id,'nome','Nome',_name,0),
    (_workspace_id,_owner_id,'endereco','Endereço','',1),
    (_workspace_id,_owner_id,'slogan','Slogan','',2),
    (_workspace_id,_owner_id,'posicionamento','Posicionamento','',3),
    (_workspace_id,_owner_id,'apartamentos_padrao','Apartamentos padrão','',4),
    (_workspace_id,_owner_id,'unidades_garden','Unidades garden','',5),
    (_workspace_id,_owner_id,'areas_comuns','Áreas comuns / diferenciais','',6),
    (_workspace_id,_owner_id,'exclusividade','Exclusividade','',7),
    (_workspace_id,_owner_id,'condicoes','Condições mencionadas','',8),
    (_workspace_id,_owner_id,'publico_alvo','Público-alvo','',9),
    (_workspace_id,_owner_id,'motivacoes','Motivações citadas','',10),
    (_workspace_id,_owner_id,'canal_oficial','Canal oficial','WhatsApp',11),
    (_workspace_id,_owner_id,'atencao','Atenção','Não prometer disponibilidade, preço, valorização garantida, aprovação de crédito ou condições específicas sem confirmação atualizada da equipe.',12)
  ON CONFLICT (workspace_id, field_key) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_crm_workspace_data(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_crm_workspace_data(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_crm_workspace(_name TEXT)
RETURNS public.crm_workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _workspace public.crm_workspaces;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Usuário não autenticado'; END IF;
  IF _name IS NULL OR length(trim(_name)) < 2 OR length(trim(_name)) > 100 THEN RAISE EXCEPTION 'Informe um nome entre 2 e 100 caracteres'; END IF;
  INSERT INTO public.crm_workspaces (owner_id, name) VALUES ((select auth.uid()), trim(_name)) RETURNING * INTO _workspace;
  PERFORM public.initialize_crm_workspace_data(_workspace.id, _workspace.owner_id, _workspace.name);
  RETURN _workspace;
END;
$$;
REVOKE ALL ON FUNCTION public.create_crm_workspace(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_crm_workspace(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.initialize_crm_workspace(uid uuid)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _workspace_id UUID;
BEGIN
  SELECT w.id INTO _workspace_id FROM public.crm_workspaces w WHERE w.owner_id = uid ORDER BY w.created_at ASC LIMIT 1;
  IF _workspace_id IS NULL THEN
    INSERT INTO public.crm_workspaces (owner_id, name) VALUES (uid, 'Meu empreendimento') RETURNING id INTO _workspace_id;
  END IF;
  PERFORM public.initialize_crm_workspace_data(_workspace_id, uid, 'Meu empreendimento');
END;
$$;

CREATE OR REPLACE FUNCTION public.on_crm_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.claim_crm_invitations_for_user(NEW.id, NEW.email);
  IF NOT EXISTS (SELECT 1 FROM public.crm_workspace_members WHERE user_id = NEW.id AND status = 'active')
     AND NOT EXISTS (SELECT 1 FROM public.crm_workspaces WHERE owner_id = NEW.id) THEN
    PERFORM public.initialize_crm_workspace(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.crm_workspace_owner_id()
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT w.owner_id FROM public.crm_workspaces w WHERE public.crm_workspace_can_access(w.id) ORDER BY w.created_at ASC LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION public.crm_workspace_role()
RETURNS TEXT LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.crm_workspace_role((SELECT w.id FROM public.crm_workspaces w WHERE public.crm_workspace_can_access(w.id) ORDER BY w.created_at ASC LIMIT 1));
$$;
CREATE OR REPLACE FUNCTION public.crm_workspace_is_owner()
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.crm_workspace_role() = 'owner'; $$;
CREATE OR REPLACE FUNCTION public.crm_workspace_can_edit()
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.crm_workspace_role() IN ('owner', 'editor'); $$;
