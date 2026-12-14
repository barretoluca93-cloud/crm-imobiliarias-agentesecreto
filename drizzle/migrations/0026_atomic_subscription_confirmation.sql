ALTER TABLE public.crm_plan_subscriptions ADD COLUMN attempt integer NOT NULL DEFAULT 1, ADD COLUMN last_error text;
ALTER POLICY "Users read own subscriptions" ON public.crm_plan_subscriptions USING (user_id = (select auth.uid()));
ALTER TABLE public.crm_account_plans ADD COLUMN billing_subscription_id uuid;
CREATE UNIQUE INDEX crm_one_open_subscription ON public.crm_plan_subscriptions(user_id) WHERE status IN ('pending','authorized','paused');
CREATE OR REPLACE FUNCTION public.crm_apply_subscription(_id uuid, _mp_id text, _status text, _paid_until timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.crm_plan_subscriptions; BEGIN
 SELECT * INTO s FROM public.crm_plan_subscriptions WHERE id = _id FOR UPDATE;
 IF NOT FOUND OR (s.mp_preapproval_id IS NOT NULL AND s.mp_preapproval_id <> _mp_id) THEN RAISE EXCEPTION 'Unknown subscription'; END IF;
 IF s.status = 'cancelled' AND _status <> 'cancelled' THEN RETURN; END IF;
 IF _status NOT IN ('pending','authorized','paused','cancelled') THEN RAISE EXCEPTION 'Invalid subscription status'; END IF;
 UPDATE public.crm_plan_subscriptions SET mp_preapproval_id = _mp_id, status = _status, paid_until = CASE WHEN _status = 'authorized' THEN _paid_until ELSE paid_until END, updated_at = now() WHERE id = _id;
 IF _status = 'authorized' AND _paid_until > now() THEN
  INSERT INTO public.crm_account_plans(user_id, plan, billing_subscription_id) VALUES(s.user_id, s.plan, s.id)
  ON CONFLICT(user_id) DO UPDATE SET plan = EXCLUDED.plan, billing_subscription_id = EXCLUDED.billing_subscription_id;
 ELSIF COALESCE(CASE WHEN _status = 'authorized' THEN _paid_until ELSE s.paid_until END, now()) <= now() THEN
  UPDATE public.crm_account_plans SET plan = 'recruta', billing_subscription_id = NULL WHERE user_id = s.user_id AND billing_subscription_id = s.id;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.crm_apply_subscription(uuid,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_apply_subscription(uuid,text,text,timestamptz) TO service_role;