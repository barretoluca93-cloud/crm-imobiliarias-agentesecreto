ALTER POLICY "own profile select" ON public.crm_profiles USING (user_id = (select auth.uid()));
ALTER POLICY "own profile insert" ON public.crm_profiles WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY "own profile update" ON public.crm_profiles USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));