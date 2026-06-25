-- Tabela para armazenar tokens OAuth do Melhor Envio
-- Apenas 1 linha (id = 1); acesso exclusivo via service_role
CREATE TABLE IF NOT EXISTS public.melhor_envio_tokens (
  id            int         PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  access_token  text        NOT NULL,
  refresh_token text        NOT NULL,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Apenas service_role acessa (sem policy pública)
ALTER TABLE public.melhor_envio_tokens ENABLE ROW LEVEL SECURITY;
