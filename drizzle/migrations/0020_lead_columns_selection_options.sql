ALTER TABLE public.crm_lead_columns ADD COLUMN selection_options jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.crm_lead_columns DROP CONSTRAINT crm_lead_columns_data_type_check;
ALTER TABLE public.crm_lead_columns ADD CONSTRAINT crm_lead_columns_data_type_check CHECK (data_type IN ('text','number','date','select'));
CREATE FUNCTION public.crm_validate_selection_options() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF jsonb_typeof(NEW.selection_options)<>'array' OR jsonb_array_length(NEW.selection_options)>100 THEN RAISE EXCEPTION 'Opções da coluna inválidas.' USING ERRCODE='23514'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.selection_options) v WHERE jsonb_typeof(v)<>'string' OR length(trim(v #>> '{}'))=0 OR length(v #>> '{}')>140) OR (SELECT count(*) FROM jsonb_array_elements(NEW.selection_options))<>(SELECT count(DISTINCT v) FROM jsonb_array_elements(NEW.selection_options) v) THEN RAISE EXCEPTION 'Opções da coluna inválidas.' USING ERRCODE='23514'; END IF;
 IF NEW.data_type='select' AND jsonb_array_length(NEW.selection_options)=0 THEN RAISE EXCEPTION 'Adicione pelo menos uma opção.' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.workspace_id=NEW.workspace_id AND l.custom_fields->>NEW.column_key IS NOT NULL AND l.custom_fields->>NEW.column_key<>'' AND NOT NEW.selection_options ? (l.custom_fields->>NEW.column_key)) AND NEW.data_type='select' THEN RAISE EXCEPTION 'Uma opção em uso não pode ser removida.' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_selection_options BEFORE INSERT OR UPDATE ON public.crm_lead_columns FOR EACH ROW EXECUTE FUNCTION public.crm_validate_selection_options();
CREATE FUNCTION public.crm_validate_lead_selections() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.crm_lead_columns c WHERE c.workspace_id=NEW.workspace_id AND c.data_type='select' AND NEW.custom_fields ? c.column_key AND NEW.custom_fields->c.column_key <> 'null'::jsonb AND NOT c.selection_options ? (NEW.custom_fields->>c.column_key)) THEN RAISE EXCEPTION 'Selecione uma opção cadastrada na coluna.' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_lead_selections BEFORE INSERT OR UPDATE OF custom_fields ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION public.crm_validate_lead_selections();