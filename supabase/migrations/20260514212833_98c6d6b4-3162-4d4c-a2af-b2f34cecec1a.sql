
-- Trigger: when an order is marked as 'paid', upsert customer (by phone) and insert a sale row
CREATE OR REPLACE FUNCTION public.sync_order_to_sales()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id uuid;
  v_email text;
  v_item record;
  v_product_summary text;
BEGIN
  -- Only act when status transitions into 'paid'
  IF NEW.status <> 'paid' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'paid' THEN
    RETURN NEW;
  END IF;

  -- Pull email from auth.users
  SELECT email INTO v_email FROM auth.users WHERE id = NEW.user_id;

  -- Find existing customer by phone (preferred) or email
  IF NEW.ship_phone IS NOT NULL AND length(trim(NEW.ship_phone)) > 0 THEN
    SELECT id INTO v_customer_id FROM public.customers
      WHERE phone = NEW.ship_phone LIMIT 1;
  END IF;
  IF v_customer_id IS NULL AND v_email IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers
      WHERE email = v_email LIMIT 1;
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (name, email, phone, notes, created_by)
    VALUES (
      COALESCE(NEW.ship_full_name, v_email, 'Cliente'),
      v_email,
      NEW.ship_phone,
      'Criado automaticamente pelo pedido ' || substr(NEW.id::text, 1, 8),
      NEW.user_id
    )
    RETURNING id INTO v_customer_id;
  ELSE
    -- Refresh contact data if missing
    UPDATE public.customers
    SET name = COALESCE(NULLIF(name, ''), NEW.ship_full_name, name),
        email = COALESCE(email, v_email),
        phone = COALESCE(phone, NEW.ship_phone),
        updated_at = now()
    WHERE id = v_customer_id;
  END IF;

  -- Build product summary from order_items
  SELECT string_agg(product_name || ' ' || variant_label || ' x' || quantity, ', ')
  INTO v_product_summary
  FROM public.order_items WHERE order_id = NEW.id;

  -- Insert sale row (idempotent guard via notes containing order id)
  IF NOT EXISTS (
    SELECT 1 FROM public.sales WHERE notes LIKE '%' || NEW.id::text || '%'
  ) THEN
    INSERT INTO public.sales (
      customer_id, sale_date, product, quantity, unit_price, total,
      channel, payment_method, notes, created_by
    ) VALUES (
      v_customer_id,
      CURRENT_DATE,
      COALESCE(v_product_summary, 'Pedido site'),
      1,
      (NEW.total_cents::numeric / 100),
      (NEW.total_cents::numeric / 100),
      'site',
      NEW.payment_method,
      'Pedido #' || substr(NEW.id::text, 1, 8) || ' (id: ' || NEW.id::text || ')',
      NEW.user_id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_order_to_sales ON public.orders;
CREATE TRIGGER trg_sync_order_to_sales
AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.sync_order_to_sales();
