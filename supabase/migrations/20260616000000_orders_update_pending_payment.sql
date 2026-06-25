-- Alinha a política de UPDATE de orders ao status real usado pelo checkout.
-- A política antiga exigia status = 'pending', mas o checkout grava
-- 'pending_payment' — então o update de stripe_session_id (feito pelo client
-- do usuário em create-order-checkout) silenciosamente não gravava.
-- Os campos financeiros continuam protegidos pelo trigger
-- prevent_order_financial_manipulation (20260527000000_security_fixes.sql).

DROP POLICY IF EXISTS "Users can update own pending orders" ON public.orders;

CREATE POLICY "Users can update own pending orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status IN ('pending', 'pending_payment'))
  WITH CHECK (auth.uid() = user_id);
