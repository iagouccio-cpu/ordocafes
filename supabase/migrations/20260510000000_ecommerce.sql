-- Products catalog
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "Anyone can view active products"
  on public.products for select
  using (active = true or public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can insert products"
  on public.products for insert
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can update products"
  on public.products for update
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can delete products"
  on public.products for delete
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

create trigger update_products_updated_at
  before update on public.products
  for each row execute function public.update_updated_at_column();

-- Product variants (SKUs)
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  weight_grams int,
  price_cents int not null,
  grind text check (grind in ('moido', 'graos')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_product_variants_product_id on public.product_variants(product_id);

alter table public.product_variants enable row level security;

create policy "Anyone can view active variants"
  on public.product_variants for select
  using (active = true or public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can insert variants"
  on public.product_variants for insert
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can update variants"
  on public.product_variants for update
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Admins can delete variants"
  on public.product_variants for delete
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

create trigger update_product_variants_updated_at
  before update on public.product_variants
  for each row execute function public.update_updated_at_column();

-- Orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  stripe_payment_intent_id text,
  stripe_session_id text,
  shipping_method text check (shipping_method in ('melhor_envio', 'retirada')),
  shipping_cost_cents int not null default 0,
  shipping_service_name text,
  melhor_envio_shipment_id text,
  total_cents int not null,
  environment text not null default 'test',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_orders_user_id on public.orders(user_id);
create index idx_orders_status on public.orders(status);

alter table public.orders enable row level security;

create policy "Users can view own orders"
  on public.orders for select
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role));

create policy "Users can insert own orders"
  on public.orders for insert
  with check (auth.uid() = user_id);

create policy "Users can update own pending orders"
  on public.orders for update
  using (auth.uid() = user_id and status = 'pending');

create policy "Admins can update any order"
  on public.orders for update
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

create trigger update_orders_updated_at
  before update on public.orders
  for each row execute function public.update_updated_at_column();

-- Order items
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_variant_id uuid references public.product_variants(id),
  quantity int not null default 1 check (quantity > 0),
  unit_price_cents int not null,
  label_snapshot text not null,
  created_at timestamptz not null default now()
);

create index idx_order_items_order_id on public.order_items(order_id);

alter table public.order_items enable row level security;

create policy "Users can view own order items"
  on public.order_items for select
  using (
    exists (
      select 1 from public.orders
      where orders.id = order_items.order_id
        and (orders.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role))
    )
  );

create policy "Users can insert order items for own orders"
  on public.order_items for insert
  with check (
    exists (
      select 1 from public.orders
      where orders.id = order_items.order_id
        and orders.user_id = auth.uid()
        and orders.status = 'pending'
    )
  );

-- Seed: initial products and variants
do $$
declare
  amber_id uuid := gen_random_uuid();
  bloom_id uuid := gen_random_uuid();
  drip_id uuid := gen_random_uuid();
begin
  insert into public.products (id, name, description) values
    (amber_id, 'Amber', 'Blend equilibrado com notas de caramelo, chocolate e castanha. Cultivado acima de 1000m na Serra do Caparaó, Alta Mogiana e Cerrado Mineiro.'),
    (bloom_id, 'Bloom', 'Micro-lote de origem única com notas de frutas vermelhas e final cítrico. Acidez brilhante e doçura natural.'),
    (drip_id, 'Drip', 'O Amber em formato drip coffee: praticidade sem abrir mão da experiência. Caixa com 6 sachês individuais.');

  insert into public.product_variants (product_id, label, weight_grams, price_cents, grind) values
    (amber_id, '200g — Moído',  200,  5500, 'moido'),
    (amber_id, '200g — Grãos',  200,  5500, 'graos'),
    (amber_id, '500g — Moído',  500,  9900, 'moido'),
    (amber_id, '500g — Grãos',  500,  9900, 'graos'),
    (bloom_id, '200g — Moído',  200,  8500, 'moido'),
    (bloom_id, '200g — Grãos',  200,  8500, 'graos'),
    (bloom_id, '500g — Moído',  500, 15000, 'moido'),
    (bloom_id, '500g — Grãos',  500, 15000, 'graos'),
    (drip_id,  '6 Sachês',      120,  4500, null);
end $$;
