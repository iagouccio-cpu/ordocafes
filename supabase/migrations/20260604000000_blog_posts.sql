-- Blog posts table for dynamic blog content with scheduling support
create table if not exists blog_posts (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  title         text not null,
  excerpt       text not null,
  content       text not null default '',   -- stored as HTML
  category      text not null default 'Geral',
  cover_image_url text,
  read_time     text not null default '5 min',
  author        text not null default 'Ordo Cafés Especiais',
  featured      boolean not null default false,
  published_at  timestamptz,               -- null = draft, future date = scheduled
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function update_blog_posts_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger blog_posts_updated_at
  before update on blog_posts
  for each row execute procedure update_blog_posts_updated_at();

-- RLS
alter table blog_posts enable row level security;

-- Anyone can read posts that are published (published_at <= now())
create policy "Published posts are publicly readable"
  on blog_posts for select
  using (published_at is not null and published_at <= now());

-- Authenticated admins can do everything
create policy "Admins can manage all blog posts"
  on blog_posts for all
  using (auth.email() = 'iago.uccio@gmail.com')
  with check (auth.email() = 'iago.uccio@gmail.com');
