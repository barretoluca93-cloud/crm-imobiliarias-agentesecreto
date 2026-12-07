CREATE OR REPLACE FUNCTION public.crm_validate_relations() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _key text; _table text; _id uuid; _workspace uuid; _row jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.crm_workspaces WHERE id=NEW.workspace_id) THEN RETURN NEW; END IF;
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