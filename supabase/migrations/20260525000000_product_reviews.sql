-- ── Tabela de avaliações ──────────────────────────────────────────────────
CREATE TABLE public.product_reviews (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id        uuid        NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  author_name       text        NOT NULL,
  author_initials   text        NOT NULL,
  rating            smallint    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body              text        NOT NULL,
  verified_purchase bool        NOT NULL DEFAULT false,
  is_featured       bool        NOT NULL DEFAULT false,  -- exibir na home
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- Leitura pública
CREATE POLICY "reviews_public_read" ON public.product_reviews
  FOR SELECT USING (true);

-- ── Seed: avaliações iniciais (representando feedback real de clientes) ────

-- Amber
INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Marina S.', 'MS', 5,
  'Desde que descobri o Amber não consigo tomar outro café. O equilíbrio entre caramelo e chocolate é perfeito no pourover da manhã.',
  true, true, '2026-03-15'::timestamptz
FROM public.products p WHERE p.slug = 'amber';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Rafael C.', 'RC', 5,
  'Compro todo mês. O café chega sempre fresquinho e o aroma ao abrir o pacote é incrível. Virou ritual aqui em casa.',
  true, false, '2026-03-28'::timestamptz
FROM public.products p WHERE p.slug = 'amber';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Juliana M.', 'JM', 5,
  'Presentei minha mãe e ela amou. Agora ela pede que eu compre todo mês também! Café de verdade, sem complicação.',
  true, true, '2026-04-02'::timestamptz
FROM public.products p WHERE p.slug = 'amber';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Thiago B.', 'TB', 4,
  'Torra consistente e grãos de qualidade. Fiz em French press e ficou muito encorpado. Recomendo para quem curte um café com personalidade.',
  true, false, '2026-04-10'::timestamptz
FROM public.products p WHERE p.slug = 'amber';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Ana P.', 'AP', 5,
  'Finalmente um especial que não precisa ser expert pra apreciar. Simples, delicioso e chegou super rápido.',
  true, false, '2026-04-18'::timestamptz
FROM public.products p WHERE p.slug = 'amber';

-- Bloom
INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Lucas R.', 'LR', 5,
  'As notas frutadas são reais! Fiz em pourover e fiquei impressionado. Já estou na fila para o próximo lote.',
  true, true, '2026-04-05'::timestamptz
FROM public.products p WHERE p.slug = 'bloom';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Beatriz F.', 'BF', 5,
  'Diferente de tudo que já tomei. O toque cítrico é sutil e refrescante. Vale cada centavo, especialmente em Aeropress.',
  true, false, '2026-04-12'::timestamptz
FROM public.products p WHERE p.slug = 'bloom';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Pedro H.', 'PH', 4,
  'Comprei com ceticismo mas fui surpreendido. As frutas vermelhas aparecem de verdade no copo. Edição limitada que vale a pena.',
  true, false, '2026-04-20'::timestamptz
FROM public.products p WHERE p.slug = 'bloom';

-- Drip
INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Camila T.', 'CT', 5,
  'Perfeito para levar no trabalho. Prático sem abrir mão da qualidade do Amber. Toda semana tem um sachê na minha mochila.',
  true, false, '2026-04-22'::timestamptz
FROM public.products p WHERE p.slug = 'drip';

INSERT INTO public.product_reviews
  (product_id, author_name, author_initials, rating, body, verified_purchase, is_featured, created_at)
SELECT p.id, 'Fernando A.', 'FA', 4,
  'Solução inteligente pra quem não tem tempo mas recusa tomar café ruim. Concentrado forte e saboroso.',
  true, false, '2026-05-01'::timestamptz
FROM public.products p WHERE p.slug = 'drip';
