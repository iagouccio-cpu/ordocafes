-- Adiciona user_id e order_id à tabela de avaliações
ALTER TABLE public.product_reviews
  ADD COLUMN user_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;

-- Índices
CREATE INDEX idx_product_reviews_user_id    ON public.product_reviews(user_id);
CREATE INDEX idx_product_reviews_product_id ON public.product_reviews(product_id);

-- Um usuário só pode avaliar o mesmo produto uma vez
CREATE UNIQUE INDEX product_reviews_one_per_user
  ON public.product_reviews(product_id, user_id)
  WHERE user_id IS NOT NULL;

-- Política de INSERT: só para usuário autenticado que tenha pedido pago
-- contendo uma variante desse produto
CREATE POLICY "reviews_verified_insert" ON public.product_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM   public.order_items  oi
      JOIN   public.product_variants pv ON pv.id = oi.product_variant_id
      JOIN   public.orders        o  ON o.id  = oi.order_id
      WHERE  o.user_id    = auth.uid()
        AND  pv.product_id = product_reviews.product_id
        AND  o.status      IN ('paid', 'shipped', 'delivered')
    )
  );
