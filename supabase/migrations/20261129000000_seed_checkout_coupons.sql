ALTER TABLE public.coupons
  ALTER COLUMN per_user_limit DROP NOT NULL;

DO $$
BEGIN
  UPDATE public.coupons
  SET
    code = 'WELCOME5',
    description = '5% off your first order above 500',
    discount_type = 'percentage',
    discount_value = 5,
    minimum_order_value = 500.01,
    maximum_discount = NULL,
    usage_limit = NULL,
    per_user_limit = 1,
    starts_at = now(),
    expires_at = NULL,
    is_active = TRUE,
    updated_at = now()
  WHERE upper(code) = 'WELCOME5';

  IF NOT FOUND THEN
    INSERT INTO public.coupons (
      code,
      description,
      discount_type,
      discount_value,
      minimum_order_value,
      maximum_discount,
      usage_limit,
      per_user_limit,
      starts_at,
      expires_at,
      is_active
    )
    VALUES (
      'WELCOME5',
      '5% off your first order above 500',
      'percentage',
      5,
      500.01,
      NULL,
      NULL,
      1,
      now(),
      NULL,
      TRUE
    );
  END IF;

  UPDATE public.coupons
  SET
    code = 'DERMAOFFER10',
    description = '10% off any order',
    discount_type = 'percentage',
    discount_value = 10,
    minimum_order_value = 0,
    maximum_discount = NULL,
    usage_limit = NULL,
    per_user_limit = NULL,
    starts_at = now(),
    expires_at = NULL,
    is_active = TRUE,
    updated_at = now()
  WHERE upper(code) = 'DERMAOFFER10';

  IF NOT FOUND THEN
    INSERT INTO public.coupons (
      code,
      description,
      discount_type,
      discount_value,
      minimum_order_value,
      maximum_discount,
      usage_limit,
      per_user_limit,
      starts_at,
      expires_at,
      is_active
    )
    VALUES (
      'DERMAOFFER10',
      '10% off any order',
      'percentage',
      10,
      0,
      NULL,
      NULL,
      NULL,
      now(),
      NULL,
      TRUE
    );
  END IF;
END
$$;
