CREATE TABLE public.crm_plan_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (plan IN ('agente','comando')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','authorized','paused','cancelled')),
  mp_preapproval_id text UNIQUE,
  checkout_url text,
  paid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_plan_subscriptions_user_idx ON public.crm_plan_subscriptions(user_id, created_at DESC);
ALTER TABLE public.crm_plan_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own subscriptions" ON public.crm_plan_subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
GRANT SELECT ON public.crm_plan_subscriptions TO authenticated;
GRANT ALL ON public.crm_plan_subscriptions TO service_role;