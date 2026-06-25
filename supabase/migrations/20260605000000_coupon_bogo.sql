-- ── Suporte a cupons BOGO (compre X, leve Y) ──────────────────────────────
-- Ex.: "Compre 3, leve 4" no Amber = a cada 4 pacotes do Amber, 1 sai grátis.

-- 1. Permite o novo discount_type 'bogo'
ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_discount_type_check;
ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_type_check
  CHECK (discount_type IN ('percent', 'fixed', 'bogo'));

-- 2. Parâmetros do BOGO (nulos para cupons percent/fixed)
ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS bogo_product_name text,  -- null = vale para qualquer produto
  ADD COLUMN IF NOT EXISTS bogo_buy_qty       int,  -- quantos paga
  ADD COLUMN IF NOT EXISTS bogo_get_qty       int;  -- quantos leva de graça (por grupo)

-- 3. Seed: Compre 3, leve 4 no Amber
--    discount_value é obrigatório (>0) mas não é usado no BOGO; guardamos o get_qty.
INSERT INTO public.coupons
  (code, discount_type, discount_value, min_order_cents, active, bogo_product_name, bogo_buy_qty, bogo_get_qty)
VALUES
  ('COMPRE3LEVE4', 'bogo', 1, 0, true, 'Amber', 3, 1)
ON CONFLICT (code) DO UPDATE SET
  discount_type     = EXCLUDED.discount_type,
  min_order_cents   = EXCLUDED.min_order_cents,
  active            = EXCLUDED.active,
  bogo_product_name = EXCLUDED.bogo_product_name,
  bogo_buy_qty      = EXCLUDED.bogo_buy_qty,
  bogo_get_qty      = EXCLUDED.bogo_get_qty;
