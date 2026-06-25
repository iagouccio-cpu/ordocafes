# Auto-Blog Ordo — Guia de Setup

Worker autônomo que publica 3 artigos por semana no blog da Ordo,
gerados pela Claude API com SEO otimizado para o mercado brasileiro.

---

## Pré-requisitos

- Node.js instalado
- Wrangler instalado: `npm install -g wrangler`
- Chave da API Anthropic: [console.anthropic.com](https://console.anthropic.com)
- Chave Service Role do Supabase: painel do Supabase → Project Settings → API → `service_role key`

---

## Passo 1 — Aplicar a migration do banco

No terminal, dentro da pasta raiz do projeto (`Ordo - Code Base`):

```bash
npx supabase db push
```

Isso cria a tabela `blog_posts` no Supabase.

---

## Passo 2 — Instalar dependências do worker

```bash
cd "workers/auto-blog"
npm install
```

---

## Passo 3 — Login no Cloudflare via Wrangler

```bash
wrangler login
```

Abre o navegador para autenticar na conta Cloudflare.

---

## Passo 4 — Adicionar os secrets

```bash
wrangler secret put ANTHROPIC_API_KEY
# Cole a chave quando solicitado

wrangler secret put SUPABASE_SERVICE_ROLE_KEY
# Cole a service_role key do Supabase quando solicitado
```

---

## Passo 5 — Deploy

```bash
wrangler deploy
```

Isso sobe o worker para o Cloudflare. O cron já estará ativo.

---

## Quando vai rodar?

O worker roda **toda segunda, quarta e sexta às 9h (horário de Brasília)**.

Configuração no `wrangler.jsonc`:
```jsonc
"crons": ["0 12 * * 1", "0 12 * * 3", "0 12 * * 5"]
// 12h UTC = 9h BRT
```

---

## Testar manualmente

Para disparar um artigo agora (sem esperar o cron):

```bash
# Na pasta workers/auto-blog
wrangler dev
```

Em outro terminal:
```bash
curl "http://localhost:8787/trigger?key=eyJhbGci"
# Use os primeiros 10 caracteres da SUPABASE_SERVICE_ROLE_KEY como ?key=
```

Ou pelo painel do Cloudflare:
- Workers → `ordo-auto-blog` → Triggers → Cron Triggers → "Run"

---

## Ver logs em produção

```bash
wrangler tail
```

Mostra os logs em tempo real do worker quando ele roda.

---

## Adicionar mais tópicos

Edite o arquivo `src/topics.ts` e adicione novos tópicos ao array `TOPICS`.

O worker processa os tópicos em ordem e pula os que já foram publicados.
Quando o banco esgotar, ele para (nenhum post duplicado).

Com 52 tópicos e 3 posts/semana, o banco atual dura **~17 semanas (~4 meses)**.

---

## Estrutura dos arquivos

```
workers/auto-blog/
├── src/
│   ├── index.ts       # Lógica principal do worker + cron handler
│   └── topics.ts      # Banco de 52+ tópicos SEO
├── wrangler.jsonc     # Config do Cloudflare (cron, vars)
├── package.json
└── tsconfig.json
```
