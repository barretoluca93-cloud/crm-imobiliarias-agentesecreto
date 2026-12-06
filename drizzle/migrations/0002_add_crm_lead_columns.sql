CREATE TABLE public.crm_lead_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  column_key text NOT NULL,
  label text NOT NULL,
  data_type text NOT NULL DEFAULT 'text' CHECK (data_type IN ('text', 'number', 'date')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, column_key)
);

CREATE INDEX crm_lead_columns_owner_sort_idx ON public.crm_lead_columns (owner_id, sort_order, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_lead_columns TO authenticated;
GRANT ALL ON public.crm_lead_columns TO service_role;

ALTER TABLE public.crm_lead_columns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can select lead columns"
ON public.crm_lead_columns FOR SELECT TO authenticated
USING ((select auth.uid()) = owner_id);

CREATE POLICY "Owners can insert lead columns"
ON public.crm_lead_columns FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Owners can update lead columns"
ON public.crm_lead_columns FOR UPDATE TO authenticated
USING ((select auth.uid()) = owner_id)
WITH CHECK ((select auth.uid()) = owner_id);

CREATE POLICY "Owners can delete lead columns"
ON public.crm_lead_columns FOR DELETE TO authenticated
USING ((select auth.uid()) = owner_id);

ALTER TABLE public.crm_leads
ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb;