ALTER TABLE public.crm_workspaces
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS brand_primary text,
  ADD COLUMN IF NOT EXISTS brand_accent text,
  ADD COLUMN IF NOT EXISTS branding_completed boolean NOT NULL DEFAULT false;
UPDATE public.crm_workspaces SET branding_completed = true;
ALTER TABLE public.crm_workspaces
  ADD CONSTRAINT crm_workspaces_brand_primary_hex CHECK (brand_primary IS NULL OR brand_primary ~ '^#[0-9a-fA-F]{6}$'),
  ADD CONSTRAINT crm_workspaces_brand_accent_hex CHECK (brand_accent IS NULL OR brand_accent ~ '^#[0-9a-fA-F]{6}$');