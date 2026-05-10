
# Plano: E-commerce Ordo Cafés

## 1. Modelagem de dados (migrations)

Novas tabelas:

- **products**: `id`, `slug` (amber/bloom/drip), `name`, `description`, `image_url`, `active`, `sort_order`
- **product_variants**: `id`, `product_id`, `weight_grams` (200/500), `grind` (moido/graos/null para Drip), `price_cents`, `stock_qty`, `sku`, `active`
- **orders**: `id`, `user_id`, `status` (pending_payment, paid, preparing, shipped, delivered, canceled), `subtotal_cents`, `shipping_cents`, `total_cents`, `shipping_method` (melhor_envio/pickup), `shipping_service` (PAC, SEDEX, etc), `tracking_code`, `stripe_session_id`, `stripe_payment_intent`, `payment_method` (card/pix), endereço completo (snapshot), `notes`
- **order_items**: `id`, `order_id`, `variant_id`, `product_name`, `variant_label`, `unit_price_cents`, `quantity`, `subtotal_cents`
- **shipping_quotes** (cache opcional): `cep`, `service`, `price_cents`, `days`, `expires_at`

RLS:
- products/variants: SELECT público (active=true), INSERT/UPDATE/DELETE só admin
- orders/order_items: usuário vê os próprios; admin vê tudo

Seed inicial: Amber, Bloom, Drip + variações com preços informados.

## 2. Página `/comprar` (catálogo + carrinho)

- Grid com 3 produtos (Amber, Bloom, Drip)
- Ao clicar: abre detalhes com seletor de **peso** (200g/500g) e **moagem** (moído/grãos) — Drip não tem variação
- Botão "Adicionar ao carrinho" (estado em Zustand ou Context + localStorage)
- Drawer de carrinho com quantidades e total

## 3. Checkout `/checkout`

Steps:
1. **Endereço**: usa o profile salvo OU permite editar. Campos: CEP, rua, número, complemento, bairro, cidade, UF
2. **Frete**:
   - Opção A: **Retirada no Faria Lima Plaza, Pinheiros/SP** (R$ 0)
   - Opção B: **Envio via Melhor Envio** — server function chama API do Melhor Envio com CEP origem (sua loja) + CEP destino + peso total → retorna lista de serviços (PAC, SEDEX, Jadlog) com preço e prazo
3. **Revisão + Pagamento**: Stripe Embedded Checkout com `payment_method_types: ['card', 'pix']`

### Integração Melhor Envio
- Requer cadastro em melhorenvio.com.br + token API (sandbox grátis)
- Adicionar secret `MELHOR_ENVIO_TOKEN` e `MELHOR_ENVIO_CEP_ORIGEM`
- Server function `quote-shipping`: POST CEP/peso → retorna cotações
- Server function `create-shipment` (após pagamento confirmado): cria etiqueta no Melhor Envio, salva `tracking_code` no pedido

### PIX no Stripe
- Habilitar `payment_method_types: ['card', 'pix']` na sessão
- **Pré-requisito**: sua conta Stripe BR precisa ter PIX ativado (você habilita no dashboard Stripe → Payments → Pix). Funds caem na conta Stripe BRL e são repassados pra sua PJ via payout normal.

## 4. Webhook Stripe (atualizar)

Estender `payments-webhook` para:
- `checkout.session.completed`: criar order com status `paid`, decrementar `stock_qty` das variants, disparar criação de etiqueta (se shipping_method=melhor_envio)
- Mandar e-mail de confirmação (opcional, fica para depois)

## 5. Área logada — `/meus-pedidos`

- Lista de pedidos do usuário com status, total, data
- Detalhe: itens, endereço, código de rastreio (link pro Melhor Envio quando houver)

## 6. Admin (em `/admin`, nova aba "Produtos" e "Pedidos")

- **Produtos**: CRUD de products + variants (preço, estoque, ativo, imagem)
- **Pedidos**: lista todos, filtro por status, ação para mudar status manualmente (preparing → shipped), ver código de rastreio

## 7. Segurança / detalhes técnicos

- Estoque controlado server-side no `checkout.session.completed` (atomic decrement)
- Validação Zod em todas as server functions
- Server function `create-checkout` recebe `cart_items[]`, valida preços contra DB (não confia no client), calcula total, gera Stripe session
- `quote-shipping` em `/api/public/` ou server function autenticada

---

## Estimativa de créditos

Funcionalidade grande, com muitas peças. Estimativa **aproximada** (build mode varia conforme complexidade real e iterações):

- Migrations + seed produtos: ~3-5 créditos
- Catálogo + carrinho: ~8-12
- Checkout (endereço + frete + Stripe): ~12-18
- Integração Melhor Envio (cotação + etiqueta): ~8-12
- Webhook + estoque + pedidos: ~6-10
- Página meus pedidos: ~4-6
- Admin produtos + admin pedidos: ~10-15
- Ajustes/iterações: ~10-20

**Total estimado: 60–100 créditos** para entregar tudo funcionando hoje. Lovable não permite estimativa exata — depende de quantas iterações forem necessárias.

## Sugestão de execução em fases (pra controlar gasto)

1. **Fase 1 (essencial, ~30-40cr)**: Produtos + catálogo + carrinho + checkout Stripe (cartão+PIX) + retirada apenas + meus pedidos + admin produtos
2. **Fase 2 (~20-30cr)**: Integração Melhor Envio (cotação + etiqueta automática)
3. **Fase 3 (~10-15cr)**: Admin de pedidos avançado, e-mails de confirmação

Posso começar pela Fase 1 ou ir direto em tudo — me diga qual prefere.

## Pré-requisitos que vou pedir quando aprovar

- Token API do Melhor Envio (sandbox primeiro, depois produção)
- CEP de origem da loja
- Habilitar PIX no painel Stripe (você faz manualmente)
- Imagens dos 3 produtos (ou geramos com IA)
