ALTER TABLE public.crm_plan_subscriptions ADD COLUMN plan_change_at timestamptz;
CREATE OR REPLACE FUNCTION public.crm_apply_subscription(_id uuid, _mp_id text, _status text, _paid_until timestamptz) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.crm_plan_subscriptions; BEGIN
 SELECT * INTO s FROM public.crm_plan_subscriptions WHERE id = _id FOR UPDATE;
 IF NOT FOUND OR (s.mp_preapproval_id IS NOT NULL AND s.mp_preapproval_id <> _mp_id) THEN RAISE EXCEPTION 'Unknown subscription'; END IF;
 IF s.status = 'cancelled' AND _status <> 'cancelled' THEN RETURN; END IF;
 IF _status NOT IN ('pending','authorized','paused','cancelled') THEN RAISE EXCEPTION 'Invalid subscription status'; END IF;
 UPDATE public.crm_plan_subscriptions SET mp_preapproval_id = _mp_id, status = _status, paid_until = CASE WHEN _status = 'authorized' AND s.plan_change_at IS NULL THEN _paid_until ELSE paid_until END, updated_at = now() WHERE id = _id;
 IF _status = 'authorized' AND _paid_until > now() AND s.plan_change_at IS NULL THEN
  INSERT INTO public.crm_account_plans(user_id, plan, billing_subscription_id) VALUES(s.user_id, s.plan, s.id)
  ON CONFLICT(user_id) DO UPDATE SET plan = EXCLUDED.plan, billing_subscription_id = EXCLUDED.billing_subscription_id;
 ELSIF COALESCE(CASE WHEN _status = 'authorized' AND s.plan_change_at IS NULL THEN _paid_until ELSE s.paid_until END, now()) <= now() THEN
  UPDATE public.crm_account_plans SET plan = 'recruta', billing_subscription_id = NULL WHERE user_id = s.user_id AND billing_subscription_id = s.id;
 END IF;
END $$;
CREATE FUNCTION public.crm_confirm_subscription_plan_change(_id uuid, _mp_id text, _plan text, _changed_at timestamptz, _paid_until timestamptz) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.crm_plan_subscriptions; BEGIN
 SELECT * INTO s FROM public.crm_plan_subscriptions WHERE id = _id FOR UPDATE;
 IF NOT FOUND OR s.mp_preapproval_id IS DISTINCT FROM _mp_id OR s.plan IS DISTINCT FROM _plan OR s.plan_change_at IS DISTINCT FROM _changed_at OR s.plan_change_at IS NULL OR s.status = 'cancelled' OR _paid_until <= now() THEN RETURN false; END IF;
 UPDATE public.crm_plan_subscriptions SET plan_change_at = NULL WHERE id = _id;
 PERFORM public.crm_apply_subscription(_id, _mp_id, 'authorized', _paid_until);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.crm_confirm_subscription_plan_change(uuid,text,text,timestamptz,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_confirm_subscription_plan_change(uuid,text,text,timestamptz,timestamptz) TO service_role;