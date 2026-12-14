CREATE TABLE public.crm_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text CHECK (char_length(full_name) <= 100),
  phone text CHECK (char_length(phone) <= 30),
  avatar text CHECK (char_length(avatar) <= 200000 AND avatar ~ '^data:image/(png|jpeg|webp);base64,'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.crm_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.crm_profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own profile insert" ON public.crm_profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own profile update" ON public.crm_profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE ON public.crm_profiles TO authenticated;
GRANT ALL ON public.crm_profiles TO service_role;