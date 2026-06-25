# Ordo Cafés Especiais — Documentação do Projeto

## O que é este projeto

Site oficial da Ordo Cafés Especiais (`ordocafes.com.br`). É um e-commerce completo de cafés especiais com:
- Venda avulsa de produtos (Amber, Bloom, Drip)
- Assinatura mensal/anual
- Blog
- Área do cliente
- Painel administrativo

---

## Páginas do site

| Rota | O que é |
|---|---|
| `/` | Homepage com hero, produtos em destaque |
| `/produtos` | Catálogo de cafés com seletor de peso e carrinho |
| `/assinatura` | Planos de assinatura (mensal e anual) |
| `/blog` | Lista de artigos |
| `/blog/preparo` | Artigo: como preparar café |
| `/blog/conservacao` | Artigo: como conservar café |
| `/login` | Login por e-mail ou Google |
| `/cadastro` | Criação de conta |
| `/minha-conta` | Área logada do cliente |
| `/comprar/checkout` | Finalização de compra avulsa (PIX ou cartão) |
| `/assinatura/checkout` | Finalização de assinatura |
| `/pedido/sucesso` | Confirmação de pedido (não indexado pelo Google) |
| `/assinatura/sucesso` | Confirmação de assinatura (não indexado) |
| `/admin` | Painel administrativo (não indexado) |
| `/sitemap.xml` | Sitemap gerado automaticamente para SEO |

---

## Serviços externos

### Supabase (banco de dados e autenticação)
- **O que faz:** Guarda todos os dados (produtos, pedidos, usuários) e cuida do login
- **Painel:** [supabase.com/dashboard](https://supabase.com/dashboard) → projeto "iagouccio-cpu's Project"
- **Chaves:** A `anon key` (pública) está no código. A `service_role key` (secreta) está configurada no Cloudflare como secret.

### Stripe (pagamentos)
- **O que faz:** Processa pagamentos de cartão de crédito e gera o QR Code/chave PIX
- **Painel:** [dashboard.stripe.com](https://dashboard.stripe.com)
- **Modo:** Em produção (`ordocafes.com.br`) usa chaves `pk_live_...` automaticamente. Em desenvolvimento usa modo sandbox.

### Cloudflare Workers (hospedagem)
- **O que faz:** Hospeda o site — substitui o Lovable
- **Painel:** [dash.cloudflare.com](https://dash.cloudflare.com) → Workers & Pages → `ordo-cafes`
- **Domínio:** `ordocafes.com.br` com DNS gerenciado pelo Cloudflare
- **Custo:** Plano gratuito (até 100.000 visitas/dia)

### Google Analytics (GA4)
- **ID:** `G-EKD42HK1N9`
- **Onde está no código:** `src/routes/__root.tsx` — já configurado, funciona automaticamente
- **Painel:** [analytics.google.com](https://analytics.google.com)

### Google OAuth
- **O que faz:** Permite login com conta Google
- **Configurado em:** Google Cloud Console + Supabase Auth → Providers → Google
- **Callback URL:** `https://lbfywbsvoncqxsyruhdy.supabase.co/auth/v1/callback`

---

## Como rodar o site localmente

Precisa ter instalado: **Node.js** e **npm**.

```bash
# 1. Entrar na pasta do projeto
cd "Z:\Ordo - Code Base"

# 2. Instalar dependências (só na primeira vez)
npm install

# 3. Rodar em modo desenvolvimento
npm run dev
```

O site abre em `http://localhost:8080`.

> **Atenção:** Em desenvolvimento, o Stripe opera em modo sandbox (pagamentos de mentira). Só vira modo real quando acessado em `ordocafes.com.br`.

---

## Como fazer deploy (publicar alterações)

```bash
cd "Z:\Ordo - Code Base"
npm run deploy
```

Isso faz o build do site e sobe automaticamente para o Cloudflare. Leva cerca de 1-2 minutos.

---

## Como o banco de dados está organizado

As principais tabelas no Supabase:

| Tabela | O que guarda |
|---|---|
| `products` | Produtos (Amber, Bloom, Drip) com nome, descrição, imagem |
| `product_variants` | Variantes de cada produto: peso (250g, 500g), preço, moagem |
| `profiles` | Dados do cliente: nome, CPF, telefone, endereço |
| `orders` | Pedidos de compra avulsa |
| `subscriptions` | Assinaturas ativas dos clientes |

Para alterar produtos, preços ou adicionar novos itens: acesse o painel do Supabase → **Table Editor**.

---

## Como a autenticação funciona

1. Cliente faz login (e-mail/senha ou Google)
2. O Supabase gera uma sessão e salva no `localStorage` do browser
3. Páginas protegidas (`/minha-conta`, `/admin`, checkouts) verificam essa sessão antes de carregar
4. Se não houver sessão, redireciona automaticamente para `/login`

---

## Como os pagamentos funcionam

### PIX
- O cliente escolhe PIX no checkout
- O sistema exibe a chave PIX da Ordo e QR Code
- O cliente paga no app do banco e envia o comprovante via WhatsApp
- O pedido é confirmado manualmente

### Cartão de crédito
- O cliente escolhe cartão no checkout
- Abre o Stripe Embedded Checkout (formulário seguro do Stripe)
- O Stripe processa o pagamento e confirma automaticamente

---

## SEO — o que está configurado

Cada página tem suas próprias meta tags. Resumo do que está ativo:

- **Títulos e descrições** únicos em cada página
- **Open Graph** (preview no WhatsApp, Facebook, LinkedIn) em todas as páginas
- **Canonical URLs** para evitar conteúdo duplicado
- **Noindex** nas páginas privadas (checkout, minha conta, admin)
- **Schema.org** (dados estruturados para o Google) na raiz
- **Sitemap** em `ordocafes.com.br/sitemap.xml`
- **Google Search Console** já verificado (`google-site-verification` no `<head>`)
- **Imagem social** em `public/social.webp` (usada nos previews de link)

---

## Testes automatizados (E2E)

O projeto tem testes que simulam um usuário real navegando pelo site — verificam se tudo funciona antes de subir para produção.

```bash
# Rodar todos os testes
npx playwright test

# Ver os testes com interface visual
npx playwright test --ui
```

Os testes cobrem: homepage, catálogo, carrinho, login, cadastro, checkout PIX, checkout cartão e assinatura.

Para os testes que precisam de login, crie um arquivo `.env.test` na raiz:
```
TEST_EMAIL=seu@email.com
TEST_PASSWORD=suasenha
```

---

## Estrutura de arquivos (resumida)

```
src/
├── routes/          → Páginas do site (cada arquivo = uma URL)
├── components/      → Componentes reutilizáveis (header, footer, carrinho...)
├── contexts/        → Estado global (autenticação, carrinho)
├── integrations/    → Conexões com Supabase e Stripe
├── lib/             → Funções utilitárias
└── assets/          → Imagens e arquivos estáticos

public/              → Arquivos públicos (favicon, social.webp)
supabase/
├── functions/       → Edge Functions do Supabase (lógica de pagamento)
└── migrations/      → Histórico de mudanças no banco de dados
e2e/                 → Testes automatizados
```

---

## Variáveis de ambiente

| Variável | Onde fica | Para que serve |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env` | URL do projeto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` | Chave pública do Supabase (anon key) |
| `VITE_PAYMENTS_CLIENT_TOKEN` | `.env.production` | Chave pública do Stripe (live) |
| `SUPABASE_URL` | Cloudflare (vars) | URL do Supabase para o servidor |
| `SUPABASE_PUBLISHABLE_KEY` | Cloudflare (vars) | Anon key para o servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | Cloudflare (secret) | Chave admin do Supabase (nunca exposta) |

---

## Acessos importantes

| Serviço | URL |
|---|---|
| Supabase | supabase.com/dashboard |
| Stripe | dashboard.stripe.com |
| Cloudflare | dash.cloudflare.com |
| Google Analytics | analytics.google.com |
| Google Cloud Console | console.cloud.google.com |
| Hostinger (domínio) | hpanel.hostinger.com |
