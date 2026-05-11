# Ordo Cafés Especiais — Documentação do Projeto

> Documentação completa do site da Ordo para referência de edições futuras.
> Última atualização: 2026-05-11

---

## 1. Visão geral

**Ordo Cafés Especiais** é um site de cafés especiais brasileiros, em pt-BR, voltado para o consumidor final. O site combina três pilares de negócio:

1. **E-commerce avulso** — venda de Amber, Bloom e Drip com variantes de peso (200g/500g) e moagem (Moído/Grãos). Pagamento via PIX.
2. **Assinatura mensal** — plano "Amber Mensal" e "Amber Anual" via Stripe (assinatura recorrente).
3. **Conteúdo & remarketing** — blog editorial e backoffice administrativo com CRM de clientes/vendas.

### URL de produção
**https://ordocafes.com.br** — deploy automático pelo Lovable.

### Tecnologias
| Camada | Stack |
|---|---|
| Frontend | React 19 + TanStack Start + TanStack Router |
| Build / Bundler | Vite 7 |
| Estilização | TailwindCSS 4 + tokens de marca customizados |
| Backend | Supabase (Postgres + Auth + Edge Functions Deno) |
| Pagamento (assinatura) | Stripe via gateway do Lovable |
| Pagamento (e-commerce) | PIX manual (chave CNPJ) |
| Hospedagem | Cloudflare Workers (via wrangler) |
| Plataforma | **Lovable** (gerencia deploy, Supabase e GitHub) |

---

## 2. Como rodar localmente

### Pré-requisitos
- Node.js 20+ (vem com `npx`)
- Bun (gerenciador de pacotes — `curl -fsSL https://bun.sh/install | bash`)

### Comandos
```bash
bun install            # instala dependências
npm run dev            # servidor de desenvolvimento em http://localhost:8080
npm run build          # build de produção (alvo Cloudflare Workers)
npm run preview        # roda o build localmente
npm run lint           # verifica linting com ESLint
npm run format         # formata código com Prettier
```

### Variáveis de ambiente
Três arquivos `.env`:

| Arquivo | Conteúdo |
|---|---|
| `.env` | Chave anon do Supabase e URL (compartilhado entre ambientes) |
| `.env.development` | `VITE_PAYMENTS_CLIENT_TOKEN=pk_test_...` (Stripe teste) |
| `.env.production` | `VITE_PAYMENTS_CLIENT_TOKEN=pk_live_...` (Stripe produção) |

Variáveis client-side precisam do prefixo `VITE_`.

---

## 3. Estrutura de pastas

```
Z:\Ordo - Code Base\
├── docs/                          ← documentação (este arquivo)
├── public/                        ← imagens estáticas (logo, hero, blog)
├── src/
│   ├── routes/                    ← TanStack Router file-based routing
│   │   ├── __root.tsx             ← layout raiz (header + footer + providers)
│   │   ├── index.tsx              ← home
│   │   ├── produtos.tsx           ← loja (listagem com variantes)
│   │   ├── assinatura.tsx         ← landing da assinatura
│   │   ├── blog.tsx               ← lista de posts
│   │   ├── blog_.preparo.tsx      ← post "Como preparar"
│   │   ├── blog_.conservacao.tsx  ← post "Conservação"
│   │   ├── login.tsx
│   │   ├── cadastro.tsx
│   │   ├── _authenticated.tsx                      ← guard de sessão
│   │   ├── _authenticated.minha-conta.tsx          ← área do cliente
│   │   ├── _authenticated.admin.tsx                ← backoffice admin
│   │   ├── _authenticated.assinatura.checkout.tsx  ← checkout assinatura
│   │   ├── _authenticated.comprar.checkout.tsx     ← checkout e-commerce
│   │   ├── assinatura.sucesso.tsx                  ← retorno do Stripe
│   │   └── routeTree.gen.ts       ← AUTO-GERADO, não editar
│   ├── components/                ← componentes reutilizáveis
│   │   ├── SiteHeader.tsx         ← header com nav e botão admin
│   │   ├── SiteFooter.tsx
│   │   ├── OrdoLogo.tsx
│   │   ├── StripeEmbeddedCheckout.tsx
│   │   ├── PaymentTestModeBanner.tsx
│   │   ├── shop/
│   │   │   └── CartDrawer.tsx     ← carrinho lateral + botão no header
│   │   └── ui/                    ← componentes shadcn-style (Button, Input, etc.)
│   ├── contexts/
│   │   ├── AuthContext.tsx        ← provider de autenticação Supabase
│   │   └── CartContext.tsx        ← estado do carrinho (apenas local)
│   ├── lib/
│   │   ├── cart.ts                ← tipos do carrinho e formatador BRL
│   │   ├── profile.ts             ← util para perfil de entrega
│   │   ├── stripe.ts              ← cliente Stripe
│   │   └── site.ts                ← constantes (WhatsApp, links Mercado Livre)
│   ├── integrations/
│   │   ├── supabase/
│   │   │   ├── client.ts          ← cliente Supabase browser
│   │   │   ├── client.server.ts   ← cliente para SSR
│   │   │   └── types.ts           ← tipos gerados (pode ficar desatualizado)
│   │   └── lovable/               ← NÃO EDITAR — gerenciado pelo Lovable
│   ├── assets/                    ← imagens importadas
│   └── styles.css                 ← tokens de marca + tailwind config
├── supabase/
│   ├── config.toml                ← config local do Supabase CLI
│   ├── migrations/                ← histórico de migrations SQL
│   └── functions/                 ← Edge Functions em Deno
│       ├── _shared/stripe.ts      ← cliente Stripe via gateway Lovable
│       ├── create-checkout/       ← cria sessão Stripe (assinatura)
│       ├── create-portal-session/ ← portal de billing
│       ├── get-stripe-price/      ← resolve lookup_key → priceId
│       ├── payments-webhook/      ← processa eventos Stripe
│       ├── calculate-shipping/    ← Melhor Envio (não deployada)
│       └── create-order-checkout/ ← checkout do e-commerce (não deployada)
├── wrangler.jsonc                 ← config Cloudflare Workers
├── vite.config.ts                 ← config Vite (preset Lovable)
├── package.json
└── README.md
```

---

## 4. Como funciona o roteamento

O projeto usa **TanStack Router em modo file-based**: cada arquivo em `src/routes/` vira uma rota baseada no nome do arquivo.

### Convenções de nomenclatura

| Arquivo | Rota | Observação |
|---|---|---|
| `index.tsx` | `/` | Home |
| `produtos.tsx` | `/produtos` | |
| `_authenticated.tsx` | `/` (layout) | Prefixo `_` = layout/guard, não vira URL |
| `_authenticated.admin.tsx` | `/admin` | Filho de `_authenticated`, herda o guard |
| `_authenticated.comprar.checkout.tsx` | `/comprar/checkout` | Pontos = aninhamento |
| `blog_.preparo.tsx` | `/blog/preparo` | `_` no final + ponto = filho sem layout do pai |

### Anatomia de uma rota
```ts
export const Route = createFileRoute("/produtos")({
  head: () => ({ meta: [{ title: "..." }] }),
  beforeLoad: async () => { /* guards/redirects aqui */ },
  component: ProdutosPage,
});
```

### Adicionar uma rota nova
1. Criar arquivo em `src/routes/` (ex: `contato.tsx`)
2. Reiniciar `npm run dev` — TanStack regenera `routeTree.gen.ts` automaticamente
3. Adicionar `<Link to="/contato">` onde for usar

**Não editar `routeTree.gen.ts` manualmente** — é regenerado a cada salvamento.

---

## 5. Autenticação

### Como o usuário entra
- **Email + senha** → `supabase.auth.signInWithPassword()`
- **Google OAuth** → passa pelo proxy do Lovable em `/~oauth/initiate` (**só funciona em produção**, dá 404 em localhost)

### Como Claude/dev acessa em localhost
Como o OAuth do Google só funciona em produção, para testar localmente:
1. Cadastre uma conta no `/cadastro` com email + senha
2. Use o "+" do Gmail se o email já estiver em uso: `iago.uccio+admin@gmail.com` cai no inbox do `iago.uccio@gmail.com`

### Admin
O acesso à área `/admin` é controlado por uma **lista de emails** hardcoded em dois arquivos:

```ts
// src/routes/_authenticated.admin.tsx
// src/components/SiteHeader.tsx
const ADMIN_EMAILS = [
  "iago.uccio@gmail.com",
  "iago.uccio+admin@gmail.com",
];
```

Para adicionar outro admin, edite esses dois arrays.

> **Por que não usar a tabela `user_roles`?**
> A tabela existe e tem RLS configurada, mas o SQL editor do Lovable está conectado a um banco diferente da produção. Inserir admin via SQL não funciona porque a FK aponta para `auth.users` em outro banco. A solução por email é o workaround prático.

---

## 6. Fluxo do e-commerce

### Passo a passo do cliente
1. Cliente entra em `/produtos`
2. Escolhe um café (Amber, Bloom ou Drip)
3. Seleciona variação (peso + moagem) — o preço atualiza em tempo real
4. Adiciona ao carrinho (drawer lateral abre)
5. Clica em "Finalizar compra"
6. Faz login se não estiver logado
7. Preenche endereço (CEP auto-completa via ViaCEP)
8. Escolhe entre **Retirada grátis** (Faria Lima Plaza) ou **Frete a combinar**
9. Confirma → tela PIX com:
   - Chave CNPJ `66.671.353/0001-21`
   - Valor total
   - Código do pedido
   - Botão **Copiar chave**
   - Botão verde **Enviar comprovante via WhatsApp** que abre o WhatsApp do dono (`5541991062525`) com a mensagem pronta

### O que está no banco quando o pedido é criado
- Tabela `orders`: pedido completo com endereço, status `pending_payment`, total
- Tabela `order_items`: um registro por variante (com snapshot do nome/label/preço unitário)

### Confirmação manual
O admin recebe o comprovante no WhatsApp, abre o `/admin`, e atualiza o status do pedido manualmente (futuramente — hoje os pedidos ficam só em `pending_payment` e a tabela `orders` é gerenciada via SQL editor).

---

## 7. Backoffice administrativo (`/admin`)

Acessível só para emails na lista `ADMIN_EMAILS`. Quatro abas:

### Aba **Vendas**
- Lista todas as vendas (manual + e-commerce)
- Botão "Nova venda" abre dialog com formulário
- Calcula total automaticamente (quantidade × preço unitário)
- Pode criar cliente inline durante a venda

### Aba **Clientes**
- Lista todos os clientes (CRM manual)
- CRUD completo: criar, editar, excluir
- Campos: nome, email, telefone, notas

### Aba **Remarketing**
- Filtros: dias desde última compra, valor mínimo gasto, produto comprado
- Exporta CSV
- Envia mensagem em massa via WhatsApp com placeholders `{nome}` e `{primeiro_nome}`

### Aba **Produtos**
- Lista produtos e variações
- **Editor inline de preço** — clique no campo, digite o novo valor em R$, Enter salva (mostra ✓ verde por 2s)
- Toggle Ativo/Inativo
- Excluir produto ou variação
- Criar novo produto / nova variação via formulário

---

## 8. Banco de dados (Supabase)

### Tabelas principais

#### `products`
Catálogo de café.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | PK |
| `slug` | text | único (`amber`, `bloom`, `drip`) |
| `name` | text | "Amber", "Bloom", "Drip" |
| `description` | text | descrição editorial |
| `image_url` | text | nullable |
| `active` | boolean | default true |
| `sort_order` | int | ordem de exibição |

#### `product_variants`
Variações de cada produto.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | PK |
| `product_id` | uuid | FK → products |
| `weight_grams` | int | 200 ou 500 (10 para Drip) |
| `grind` | text | `'moido'`, `'graos'` ou null |
| `price_cents` | int | preço em centavos |
| `stock_qty` | int | estoque |
| `sku` | text | opcional |
| `active` | boolean | default true |

> **Importante:** não existe coluna `label`. O rótulo "200g — Moído" é construído no front a partir de `weight_grams + grind`.

#### `orders`
Pedidos do e-commerce.

| Coluna | Tipo |
|---|---|
| `id`, `user_id`, `status` | uuid / uuid / text |
| `subtotal_cents`, `shipping_cents`, `total_cents` | int |
| `shipping_method` | `'pickup'` ou `'melhor_envio'` ou `'combinar'` |
| `shipping_service`, `tracking_code` | text |
| `ship_full_name`, `ship_phone`, `ship_cpf` | text |
| `ship_zip`, `ship_street`, `ship_number`, `ship_complement`, `ship_neighborhood`, `ship_city`, `ship_state` | text |
| `payment_method`, `stripe_session_id`, `stripe_payment_intent`, `notes` | text |

**Status possíveis:** `pending_payment`, `paid`, `preparing`, `shipped`, `delivered`, `canceled`, `refunded`.

#### `order_items`
| Coluna | Tipo |
|---|---|
| `id`, `order_id`, `variant_id` | uuid |
| `product_name`, `variant_label` | text (snapshot na hora da compra) |
| `unit_price_cents`, `quantity`, `subtotal_cents` | int |

#### `profiles`
Perfil de entrega do usuário (vinculado 1:1 com `auth.users`).

#### `user_roles`
`user_id` + `role` (enum: `'admin'`, `'user'`). Por enquanto não usado para gate de admin (ver seção 5).

#### `subscriptions`
Estado da assinatura Stripe (atualizado pelo `payments-webhook`).

#### `customers` e `sales`
CRM e log de vendas manuais do backoffice.

### Row Level Security (RLS)
Todas as tabelas têm RLS habilitada. Em produção (banco do Lovable):
- `products` / `product_variants`: leitura pública para itens ativos, escrita só admin
- `orders` / `order_items`: usuário vê só os próprios; admin vê todos
- `profiles`: cada usuário só vê o próprio
- `subscriptions`: idem perfil

> **Issue conhecido:** falta uma policy INSERT em `orders` para usuários comuns. Por isso o checkout tem um fallback que segue para o PIX mesmo sem persistir o pedido. Para corrigir, é necessário pedir ao chat do Lovable para rodar:
> ```sql
> CREATE POLICY "Users can create own orders"
>   ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id);
> CREATE POLICY "Users can create own order items"
>   ON public.order_items FOR INSERT WITH CHECK (
>     EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
>   );
> ```

---

## 9. Pagamentos

### Stripe (apenas para assinatura)
- Gateway: `https://connector-gateway.lovable.dev/stripe` (gateway do Lovable)
- Modo teste vs produção é detectado pelo prefixo da chave (`pk_test_` vs `pk_live_`)
- Preços precisam estar cadastrados no Stripe com `lookup_key` (ex: `amber_mensal`, `amber_anual`)
- Fluxo:
  1. Cliente escolhe plano → verifica se perfil está completo (`isProfileComplete()`)
  2. Front chama Edge Function `create-checkout` com o `lookup_key`
  3. Edge Function cria a sessão Stripe e retorna o `clientSecret`
  4. Front renderiza `<StripeEmbeddedCheckout>` (iframe)
  5. Cliente paga → Stripe dispara webhook → `payments-webhook` atualiza tabela `subscriptions`

### PIX (e-commerce)
- Chave CNPJ: `66.671.353/0001-21`
- Sem integração — confirmação é manual pelo dono via WhatsApp
- Bot enviado via `wa.me/5541991062525` com mensagem pré-formatada

---

## 10. Edge Functions (Supabase)

Localizadas em `supabase/functions/` e escritas em Deno TypeScript.

### Deployadas (gerenciadas pelo Lovable)
| Função | O que faz |
|---|---|
| `create-checkout` | Cria sessão Stripe para assinatura |
| `create-portal-session` | Abre o portal de billing do Stripe |
| `get-stripe-price` | Resolve `lookup_key` → priceId |
| `payments-webhook` | Atualiza tabela `subscriptions` quando Stripe envia evento |

### No repo mas **não deployadas**
| Função | Por que não foi deployada |
|---|---|
| `calculate-shipping` | Falta token Melhor Envio + acesso de deploy ao Supabase |
| `create-order-checkout` | Pendente RLS + acesso de deploy |

> **Importante:** o deploy dessas funções só é possível via chat do Lovable (que consome créditos) porque o projeto Supabase está sob a conta da Lovable.

---

## 11. Estilização

### Tokens de marca (em `src/styles.css`)
| Token | Cor | Uso |
|---|---|---|
| `--ink` | preto profundo | textos principais, fundos escuros |
| `--cream` | bege claro | fundo principal do site |
| `--ember` | laranja queimado | CTAs, destaques |
| `--ember-deep` | laranja escuro | hover, gradiente |

### Classes Tailwind
```html
<div class="bg-ember text-ember-foreground">CTA principal</div>
<p class="text-ink/70">Texto secundário</p>
<button class="rounded-full bg-cream text-ink">Botão alternativo</button>
```

### Fontes
- **DM Serif Display** → títulos (`font-display`)
- **Inter** → corpo (`font-sans`, default)

---

## 12. Deploy e produção

### Como funciona o deploy
1. Você faz mudanças no **chat do Lovable** (lovable.dev)
2. Lovable executa e dá commit no GitHub (`github.com/iagouccio-cpu/ordocafes`)
3. Lovable também faz o deploy direto no Cloudflare Workers (URL `ordocafes.com.br`)

### Mudanças via GitHub direto
Pushes manuais para o GitHub **NÃO** disparam deploy em produção — o Lovable usa o codebase interno deles. Para fazer mudanças via GitHub e ver em produção:
1. Faça commit + push para `main`
2. Abra o Lovable e peça "atualize meu projeto com as mudanças do GitHub" no chat (consome crédito)
3. Lovable sincroniza e republica

### Acesso administrativo limitado
| Recurso | Acesso |
|---|---|
| Dashboard Supabase (lbfywbsvoncqxsyruhdy) | **Sem acesso** (do Lovable) |
| Deploy de Edge Functions | **Só via Lovable** |
| Variáveis de ambiente do Supabase | **Só via Lovable** |
| Cloudflare Workers | **Só via Lovable** |
| GitHub | Acesso total via `github.com/iagouccio-cpu/ordocafes` |

---

## 13. Problemas conhecidos / cuidados

### Rebase do Lovable sobrescreve mudanças locais
Sempre que o Lovable publica, ele dá push no GitHub. Se você fez commits locais que ainda não estão sincronizados, eles podem ficar "para trás". Comandos seguros:
```bash
git stash
git pull --rebase origin main
git stash pop
```

### Caracteres bugados em arquivos
Já tivemos issues onde o Lovable salvou arquivos com:
- **BOM UTF-8** no começo (`EF BB BF`) — Vite quebra
- **Aspas curvas** (`"` `"`) ao invés de aspas retas (`"`)

Se Vite reclamar de "Unexpected character", verificar com:
```powershell
$bytes = [System.IO.File]::ReadAllBytes("caminho/do/arquivo.tsx")
$bytes[0..10] | ForEach-Object { $_.ToString("X2") }
```

### Cache do PostgREST do Supabase
Quando se faz mudanças de schema via SQL editor, o PostgREST pode levar um tempo para atualizar o cache. Para forçar:
```sql
NOTIFY pgrst, 'reload schema';
```

### `auth.users` no SQL editor do Lovable
O SQL editor que abre pelo Lovable conecta em um banco **diferente** do banco de produção do site. Por isso `SELECT * FROM auth.users` pode vir vazio mesmo com usuários cadastrados. Não confiar 100% no que o SQL editor mostra.

### Tipos do Supabase desatualizados
O arquivo `src/integrations/supabase/types.ts` é gerado automaticamente, mas pode ficar desatualizado em relação ao banco real. Se TypeScript reclamar de uma coluna que existe no banco, ignore o erro ou regere o arquivo:
```bash
supabase gen types typescript --project-id lbfywbsvoncqxsyruhdy > src/integrations/supabase/types.ts
```
(Esse comando requer login no Supabase, que não temos — então normalmente vivemos com `// @ts-ignore` em alguns pontos.)

---

## 14. Configuração de números e dados

Lugares para alterar dados de contato/empresa:

| O que | Onde |
|---|---|
| Chave PIX | `src/routes/_authenticated.comprar.checkout.tsx` → constante `PIX_KEY` |
| Número do WhatsApp | `src/lib/site.ts` → `WHATSAPP_NUMBER` |
| Endereço de retirada | `_authenticated.comprar.checkout.tsx` (texto "Faria Lima Plaza") |
| Emails admin | `_authenticated.admin.tsx` + `SiteHeader.tsx` → `ADMIN_EMAILS` |
| Links Mercado Livre | `src/lib/site.ts` → `MERCADO_LIVRE` |
| Preços de assinatura | Stripe Dashboard (lookup_keys `amber_mensal` / `amber_anual`) |
| Preços de produtos | Admin → aba Produtos → editor inline |

---

## 15. Próximos passos sugeridos

Coisas que faltam para o site estar 100%:

1. **RLS de orders** — solicitar ao Lovable que rode o SQL de policy INSERT (seção 8)
2. **Edge Functions** — deployar `calculate-shipping` e `create-order-checkout` via Lovable
3. **Melhor Envio** — criar conta, obter token, configurar Edge Function de frete
4. **Webhook de Stripe** — atualizar `payments-webhook` para lidar com pedidos do e-commerce (não só assinaturas)
5. **Status do pedido no admin** — adicionar interface para mudar status de pedidos (`pending_payment` → `paid` → `shipped` etc.)
6. **Notificação por email** — disparar email para o cliente quando o pedido for marcado como pago/enviado

---

## 16. Contato e recursos

- **Repositório GitHub:** https://github.com/iagouccio-cpu/ordocafes (privado)
- **Lovable:** https://lovable.dev (projeto do Iago)
- **Supabase Project ID:** `lbfywbsvoncqxsyruhdy`
- **URL produção:** https://ordocafes.com.br
- **WhatsApp:** +55 41 99106-2525
- **PIX (CNPJ):** 66.671.353/0001-21
