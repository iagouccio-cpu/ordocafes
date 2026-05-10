
-- PRODUCTS
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active products"
  ON public.products FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage products"
  ON public.products FOR ALL USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_products_updated
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- VARIANTS
CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  weight_grams INTEGER NOT NULL,
  grind TEXT, -- 'moido' | 'graos' | NULL (drip)
  price_cents INTEGER NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  sku TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, weight_grams, grind)
);
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active variants"
  ON public.product_variants FOR SELECT USING (active = true OR has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage variants"
  ON public.product_variants FOR ALL USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_variants_updated
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_variants_product ON public.product_variants(product_id);

-- ORDERS
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_payment',
  -- pending_payment, paid, preparing, shipped, delivered, canceled, refunded
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  shipping_method TEXT NOT NULL, -- 'pickup' | 'melhor_envio'
  shipping_service TEXT,
  tracking_code TEXT,
  ship_full_name TEXT,
  ship_phone TEXT,
  ship_cpf TEXT,
  ship_zip TEXT,
  ship_street TEXT,
  ship_number TEXT,
  ship_complement TEXT,
  ship_neighborhood TEXT,
  ship_city TEXT,
  ship_state TEXT,
  payment_method TEXT, -- 'card' | 'pix'
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own orders"
  ON public.orders FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage orders"
  ON public.orders FOR ALL USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_orders_updated
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_orders_user ON public.orders(user_id);
CREATE INDEX idx_orders_status ON public.orders(status);

-- ORDER ITEMS
CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  subtotal_cents INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own order items"
  ON public.order_items FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR has_role(auth.uid(), 'admin')))
  );
CREATE POLICY "Admins manage order items"
  ON public.order_items FOR ALL USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE INDEX idx_order_items_order ON public.order_items(order_id);

-- SEED PRODUCTS
INSERT INTO public.products (slug, name, description, sort_order) VALUES
  ('amber', 'Amber', 'Café especial Amber — notas equilibradas e doçura natural.', 1),
  ('bloom', 'Bloom', 'Café especial Bloom — perfil floral e complexo.', 2),
  ('drip',  'Drip',  'Drip coffee bag — pratico para levar a qualquer lugar.', 3);

-- SEED VARIANTS
WITH p AS (SELECT id, slug FROM public.products)
INSERT INTO public.product_variants (product_id, weight_grams, grind, price_cents, stock_qty) VALUES
  ((SELECT id FROM p WHERE slug='amber'), 200, 'graos', 5500, 50),
  ((SELECT id FROM p WHERE slug='amber'), 200, 'moido', 5500, 50),
  ((SELECT id FROM p WHERE slug='amber'), 500, 'graos', 9900, 30),
  ((SELECT id FROM p WHERE slug='amber'), 500, 'moido', 9900, 30),
  ((SELECT id FROM p WHERE slug='bloom'), 200, 'graos', 8500, 50),
  ((SELECT id FROM p WHERE slug='bloom'), 200, 'moido', 8500, 50),
  ((SELECT id FROM p WHERE slug='bloom'), 500, 'graos', 15000, 30),
  ((SELECT id FROM p WHERE slug='bloom'), 500, 'moido', 15000, 30),
  ((SELECT id FROM p WHERE slug='drip'), 10, NULL, 1500, 100);
