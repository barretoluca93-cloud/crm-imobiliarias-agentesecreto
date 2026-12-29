ALTER TABLE public.crm_leads ALTER COLUMN code DROP EXPRESSION;

CREATE OR REPLACE FUNCTION public.crm_assign_lead_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.code := 'LD-' || lpad(NEW.seq_num::text, 4, '0');
  ELSE
    NEW.code := OLD.code;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER zz_assign_lead_code
BEFORE INSERT OR UPDATE ON public.crm_leads
FOR EACH ROW EXECUTE FUNCTION public.crm_assign_lead_code();

COMMENT ON COLUMN public.crm_leads.code IS 'Automatic immutable lead code: new leads use LD-, existing codes are preserved.';