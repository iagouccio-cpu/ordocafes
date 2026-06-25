-- ── Trigger: impede usuários comuns de alterar campos financeiros ──────────
-- Service role (auth.uid() = null) e admins podem alterar livremente.
-- Usuários autenticados comuns NÃO podem alterar: total_cents, subtotal_cents,
-- shipping_cents, discount_cents, coupon_id após a criação do pedido.

CREATE OR REPLACE FUNCTION public.prevent_order_financial_manipulation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_uid  uuid;
  v_admin boolean := false;
BEGIN
  v_uid := auth.uid();

  -- Service role não tem JWT → uid é null → pode tudo (webhooks, Edge Functions)
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Admin pode tudo
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = v_uid AND role = 'admin'
  ) INTO v_admin;
  IF v_admin THEN
    RETURN NEW;
  END IF;

  -- Bloqueia alteração de campos financeiros por usuários comuns
  IF NEW.total_cents     <> OLD.total_cents     OR
     NEW.subtotal_cents  <> OLD.subtotal_cents  OR
     NEW.shipping_cents  <> OLD.shipping_cents  OR
     NEW.discount_cents  <> OLD.discount_cents  OR
     (NEW.coupon_id IS DISTINCT FROM OLD.coupon_id) THEN
    RAISE EXCEPTION 'Alteração de campos financeiros não permitida';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_order_financial_manipulation
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.prevent_order_financial_manipulation();
