-- Customers table
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  phone text,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customers_name on public.customers(name);
create index idx_customers_email on public.customers(email);

alter table public.customers enable row level security;

create policy "Admins can view customers"
  on public.customers for select
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can insert customers"
  on public.customers for insert
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins can update customers"
  on public.customers for update
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can delete customers"
  on public.customers for delete
  using (public.has_role(auth.uid(), 'admin'));

create trigger update_customers_updated_at
  before update on public.customers
  for each row execute function public.update_updated_at_column();

-- Sales table
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  sale_date date not null default current_date,
  product text not null,
  quantity numeric not null default 1,
  unit_price numeric,
  total numeric not null,
  channel text,
  payment_method text,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_sales_customer_id on public.sales(customer_id);
create index idx_sales_sale_date on public.sales(sale_date desc);

alter table public.sales enable row level security;

create policy "Admins can view sales"
  on public.sales for select
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can insert sales"
  on public.sales for insert
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admins can update sales"
  on public.sales for update
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins can delete sales"
  on public.sales for delete
  using (public.has_role(auth.uid(), 'admin'));

create trigger update_sales_updated_at
  before update on public.sales
  for each row execute function public.update_updated_at_column();