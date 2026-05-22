
-- Orders: campos MP
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS mercadopago_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS mercadopago_preference_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_environment TEXT NOT NULL DEFAULT 'sandbox';

CREATE INDEX IF NOT EXISTS idx_orders_mp_payment ON public.orders(mercadopago_payment_id);
CREATE INDEX IF NOT EXISTS idx_orders_mp_preference ON public.orders(mercadopago_preference_id);

-- Subscriptions: campos MP
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS mercadopago_preapproval_id TEXT,
  ADD COLUMN IF NOT EXISTS mercadopago_payer_id TEXT;

CREATE INDEX IF NOT EXISTS idx_subscriptions_mp_preapproval ON public.subscriptions(mercadopago_preapproval_id);

-- Permitir que o service role (webhook) insira/atualize assinaturas (hoje não tem nenhuma policy de write)
DROP POLICY IF EXISTS "Service role manages subscriptions" ON public.subscriptions;
CREATE POLICY "Service role manages subscriptions"
  ON public.subscriptions
  FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Tabela de cobranças de frete da assinatura (cobrança avulsa mensal junto da renovação)
CREATE TABLE IF NOT EXISTS public.subscription_shipping_charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  period_start TIMESTAMPTZ NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  mercadopago_payment_id TEXT,
  payment_environment TEXT NOT NULL DEFAULT 'sandbox',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_ship_subscription ON public.subscription_shipping_charges(subscription_id);
CREATE INDEX IF NOT EXISTS idx_sub_ship_user ON public.subscription_shipping_charges(user_id);

ALTER TABLE public.subscription_shipping_charges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own shipping charges"
  ON public.subscription_shipping_charges
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins manage shipping charges"
  ON public.subscription_shipping_charges
  FOR ALL
  TO public
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role manages shipping charges"
  ON public.subscription_shipping_charges
  FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TRIGGER update_subscription_shipping_charges_updated_at
  BEFORE UPDATE ON public.subscription_shipping_charges
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
