-- Regression check for legacy lead codes. The inner block rolls back all writes.
DO $$
DECLARE
  lead_id uuid;
  original_code text;
  updated_code text;
BEGIN
  SELECT id, code INTO lead_id, original_code
  FROM public.crm_leads WHERE code LIKE 'STJ-%' ORDER BY id LIMIT 1;
  IF lead_id IS NULL THEN
    RAISE EXCEPTION 'Expected an existing legacy lead for the regression check';
  END IF;
  BEGIN
    UPDATE public.crm_leads SET code = 'LD-9999' WHERE id = lead_id
      RETURNING code INTO updated_code;
    IF updated_code IS DISTINCT FROM original_code THEN
      RAISE EXCEPTION 'Existing lead code changed';
    END IF;
    RAISE SQLSTATE 'ZL001' USING MESSAGE = 'Rollback successful regression check';
  EXCEPTION WHEN SQLSTATE 'ZL001' THEN
    NULL;
  END;
END;
$$;