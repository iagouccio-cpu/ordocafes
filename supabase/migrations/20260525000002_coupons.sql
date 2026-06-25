-- ── Tabela de cupons ──────────────────────────────────────────────────────
CREATE TABLE public.coupons (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text        NOT NULL UNIQUE,
  discount_type   text        NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value  int         NOT NULL CHECK (discount_value > 0),
  min_order_cents int         NOT NULL DEFAULT 0,
  max_uses        int,                      -- null = ilimitado
  used_count      int         NOT NULL DEFAULT 0,
  valid_until     timestamptz,              -- null = sem validade
  active          boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Leitura pública (o usuário já sabe o código que está digitando)
CREATE POLICY "coupons_public_read" ON public.coupons
  FOR SELECT USING (active = true);

-- Admin pode tudo
CREATE POLICY "coupons_admin_all" ON public.coupons
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ── Adiciona cupom ao pedido ───────────────────────────────────────────────
ALTER TABLE public.orders
  ADD COLUMN coupon_id      uuid REFERENCES public.coupons(id) ON DELETE SET NULL,
  ADD COLUMN discount_cents int  NOT NULL DEFAULT 0;

-- ── Trigger: incrementa used_count quando pedido é pago ───────────────────
CREATE OR REPLACE FUNCTION public.increment_coupon_usage()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NEW.status = 'paid' AND OLD.status <> 'paid' AND NEW.coupon_id IS NOT NULL THEN
    UPDATE public.coupons SET used_count = used_count + 1 WHERE id = NEW.coupon_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_order_paid_increment_coupon
  AFTER UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.increment_coupon_usage();

-- ── Seed: cupom de teste ───────────────────────────────────────────────────
INSERT INTO public.coupons (code, discount_type, discount_value, min_order_cents, active)
VALUES ('ORDO10', 'percent', 10, 0, true);
