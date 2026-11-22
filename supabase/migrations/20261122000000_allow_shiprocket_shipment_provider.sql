DO $$
DECLARE
  existing_provider_check text;
BEGIN
  SELECT pg_get_expr(conbin, conrelid)
  INTO existing_provider_check
  FROM pg_constraint
  WHERE conrelid = 'public.shipments'::regclass
    AND conname = 'shipments_provider_check'
    AND contype = 'c';

  IF existing_provider_check IS NULL THEN
    RAISE EXCEPTION 'Could not find the shipments_provider_check constraint.';
  END IF;

  ALTER TABLE public.shipments
    DROP CONSTRAINT shipments_provider_check;

  EXECUTE format(
    'ALTER TABLE public.shipments ADD CONSTRAINT shipments_provider_check CHECK ((%s) OR provider = %L)',
    existing_provider_check,
    'shiprocket'
  );
END
$$;
