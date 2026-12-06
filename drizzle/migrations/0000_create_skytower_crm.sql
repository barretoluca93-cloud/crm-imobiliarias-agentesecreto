-- 1. Leads table matching all columns of CRM_SkyTower_Jacare.xlsx
CREATE TABLE public.crm_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  seq_num INTEGER NOT NULL,
  code TEXT GENERATED ALWAYS AS ('STJ-' || lpad(seq_num::text, 4, '0')) STORED,
  data_entrada DATE NOT NULL DEFAULT CURRENT_DATE,
  nome TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  origem_lead TEXT NOT NULL DEFAULT '',
  campanha_anuncio TEXT NOT NULL DEFAULT '',
  interesse_principal TEXT NOT NULL DEFAULT '',
  tipo_unidade TEXT NOT NULL DEFAULT '',
  finalidade TEXT NOT NULL DEFAULT '',
  faixa_renda TEXT NOT NULL DEFAULT '',
  forma_pagamento TEXT NOT NULL DEFAULT '',
  possui_fgts TEXT NOT NULL DEFAULT '',
  prazo_compra TEXT NOT NULL DEFAULT '',
  etapa_funil TEXT NOT NULL DEFAULT 'Novo lead',
  temperatura TEXT NOT NULL DEFAULT 'Morno',
  ultimo_contato DATE,
  proxima_acao TEXT NOT NULL DEFAULT '',
  data_proxima_acao DATE,
  responsavel TEXT NOT NULL DEFAULT '',
  objecoes_duvidas TEXT NOT NULL DEFAULT '',
  necessidades_criterios TEXT NOT NULL DEFAULT '',
  historico TEXT NOT NULL DEFAULT '',
  visita_agendada TEXT NOT NULL DEFAULT 'Não',
  data_visita DATE,
  proposta_enviada TEXT NOT NULL DEFAULT 'Não',
  valor_proposta NUMERIC(14, 2),
  motivo_perda_pausa TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, seq_num)
);

CREATE INDEX crm_leads_owner_created_idx ON public.crm_leads (owner_id, created_at DESC);
CREATE INDEX crm_leads_owner_etapa_idx ON public.crm_leads (owner_id, etapa_funil);
CREATE INDEX crm_leads_owner_code_idx ON public.crm_leads (owner_id, code);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_leads TO authenticated;
GRANT ALL ON public.crm_leads TO service_role;

ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own leads"
  ON public.crm_leads FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE POLICY "Users can insert own leads"
  ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can update own leads"
  ON public.crm_leads FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can delete own leads"
  ON public.crm_leads FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE OR REPLACE FUNCTION public.assign_crm_lead_seq_num()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.seq_num IS NULL OR NEW.seq_num <= 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('crm_leads_' || NEW.owner_id::text));
    SELECT COALESCE(MAX(seq_num), 0) + 1
      INTO NEW.seq_num
      FROM public.crm_leads
     WHERE owner_id = NEW.owner_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crm_leads_seq_num
  BEFORE INSERT ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_crm_lead_seq_num();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_crm_leads_updated_at
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 2. Editable dropdown lists from sheet "Listas"
CREATE TABLE public.crm_list_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, category, label)
);

CREATE INDEX crm_list_options_owner_cat_idx ON public.crm_list_options (owner_id, category, sort_order);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_list_options TO authenticated;
GRANT ALL ON public.crm_list_options TO service_role;

ALTER TABLE public.crm_list_options ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own list options"
  ON public.crm_list_options FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE POLICY "Users can insert own list options"
  ON public.crm_list_options FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can update own list options"
  ON public.crm_list_options FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can delete own list options"
  ON public.crm_list_options FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);

-- 3. Enterprise context from sheet "Contexto SkyTower"
CREATE TABLE public.crm_context_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  value TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, field_key)
);

CREATE INDEX crm_context_items_owner_sort_idx ON public.crm_context_items (owner_id, sort_order);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_context_items TO authenticated;
GRANT ALL ON public.crm_context_items TO service_role;

ALTER TABLE public.crm_context_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own context items"
  ON public.crm_context_items FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE POLICY "Users can insert own context items"
  ON public.crm_context_items FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can update own context items"
  ON public.crm_context_items FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can delete own context items"
  ON public.crm_context_items FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE TRIGGER trg_crm_context_items_updated_at
  BEFORE UPDATE ON public.crm_context_items
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 4. Unlimited API keys with request tracking
CREATE TABLE public.crm_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  request_count BIGINT NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX crm_api_keys_owner_created_idx ON public.crm_api_keys (owner_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_api_keys TO authenticated;
GRANT ALL ON public.crm_api_keys TO service_role;

ALTER TABLE public.crm_api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own api keys"
  ON public.crm_api_keys FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE POLICY "Users can insert own api keys"
  ON public.crm_api_keys FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can update own api keys"
  ON public.crm_api_keys FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Users can delete own api keys"
  ON public.crm_api_keys FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);
