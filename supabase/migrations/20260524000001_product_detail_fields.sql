-- Campos de conteúdo rico para páginas de detalhe dos produtos
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS long_description  text,
  ADD COLUMN IF NOT EXISTS origin            text,        -- ex: "Brasil · Minas Gerais"
  ADD COLUMN IF NOT EXISTS altitude          text,        -- ex: "1.100–1.300m"
  ADD COLUMN IF NOT EXISTS process_method    text,        -- ex: "Natural"
  ADD COLUMN IF NOT EXISTS variety           text,        -- ex: "Bourbon, Catuaí"
  ADD COLUMN IF NOT EXISTS roast_level       text,        -- ex: "Média"
  ADD COLUMN IF NOT EXISTS tasting_notes     text,        -- ex: "Caramelo, chocolate amargo e castanha"
  ADD COLUMN IF NOT EXISTS story             text;        -- parágrafo "a história desse lote"

-- Supabase Storage bucket para imagens de produto (criado via dashboard ou aqui via SQL)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', true)
-- ON CONFLICT DO NOTHING;
