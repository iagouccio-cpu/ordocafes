-- Email leads capturados pelo popup de exit-intent
create table public.email_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'exit_popup',
  coupon text,
  created_at timestamptz not null default now()
);

alter table public.email_leads enable row level security;

create policy "Admins can view email_leads"
  on public.email_leads for select
  using (public.has_role(auth.uid(), 'admin'));

-- Inserção pública: qualquer visitante pode capturar o lead
create policy "Anyone can insert email_leads"
  on public.email_leads for insert
  with check (true);

-- Log de envios de WhatsApp (evita duplicatas e registra histórico)
create table public.whatsapp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  phone text not null,
  message_type text not null,
  status text not null default 'sent',
  error text,
  sent_at timestamptz not null default now()
);

create index idx_whatsapp_logs_user_type on public.whatsapp_logs(user_id, message_type);

alter table public.whatsapp_logs enable row level security;

create policy "Admins can view whatsapp_logs"
  on public.whatsapp_logs for select
  using (public.has_role(auth.uid(), 'admin'));
