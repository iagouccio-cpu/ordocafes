-- A tabela order_items acumulou colunas de duas migrações (ecommerce.sql e
-- 20260510133210). O checkout usa o schema novo (variant_id, product_name,
-- variant_label, subtotal_cents) e NÃO preenche a coluna legada
-- label_snapshot, que ficou NOT NULL → o INSERT dos itens quebrava com
-- "null value in column label_snapshot". Soltamos o NOT NULL das colunas
-- legadas para não bloquear a gravação.

ALTER TABLE public.order_items ALTER COLUMN label_snapshot DROP NOT NULL;

-- Garante (idempotente) a política de INSERT para usuários autenticados.
DROP POLICY IF EXISTS "Users can insert order items for own orders" ON public.order_items;
DROP POLICY IF EXISTS "Users can create own order items" ON public.order_items;

CREATE POLICY "Users can create own order items"
  ON public.order_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );
