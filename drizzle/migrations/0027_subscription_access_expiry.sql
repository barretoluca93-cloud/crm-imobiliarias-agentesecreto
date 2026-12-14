CREATE OR REPLACE FUNCTION public.crm_account_plan(_owner uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT COALESCE((SELECT CASE WHEN p.billing_subscription_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.crm_plan_subscriptions s WHERE s.id=p.billing_subscription_id AND s.paid_until > now()) THEN 'recruta' ELSE p.plan END FROM public.crm_account_plans p WHERE p.user_id=_owner), 'recruta');
$$;
REVOKE EXECUTE ON FUNCTION public.crm_account_plan(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_account_plan(uuid) TO service_role;