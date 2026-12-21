-- Chợ Tốt Macao V17: initial Supabase schema (Phase 2 starting point)
-- Review and apply in a new Supabase project. This file is a baseline, not a production security audit.
create extension if not exists pgcrypto;
create type public.app_role as enum ('user','merchant','admin');
create type public.listing_status as enum ('draft','published','paused','sold','archived');
create type public.currency_code as enum ('VND','MOP','HKD','CNY','USD');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Thành viên Macao',
  avatar_url text,
  phone text,
  whatsapp text,
  preferred_currency public.currency_code not null default 'MOP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  primary key(user_id, role)
);
create table public.categories (
  id text primary key,
  name_vi text not null,
  icon text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  fields_schema jsonb not null default '{}'::jsonb
);
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  logo_url text,
  cover_url text,
  phone text,
  whatsapp text,
  address text,
  location_label text,
  opening_hours jsonb not null default '{}'::jsonb,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.store_categories (
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id text not null references public.categories(id),
  primary key(store_id, category_id)
);
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  category_id text not null references public.categories(id),
  title text not null,
  description text,
  price numeric(14,2),
  price_max numeric(14,2),
  currency public.currency_code not null default 'MOP',
  location_label text,
  status public.listing_status not null default 'draft',
  category_data jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listing_price_nonnegative check (price is null or price >= 0),
  constraint listing_price_max_nonnegative check (price_max is null or price_max >= 0)
);
create index listings_category_status_idx on public.listings(category_id,status,published_at desc);
create index listings_owner_idx on public.listings(owner_id,created_at desc);
create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,listing_id)
);
create table public.store_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,store_id)
);
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_participants_differ check (buyer_id <> seller_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check(status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create table public.exchange_rates (
  id bigint generated always as identity primary key,
  base_currency public.currency_code not null,
  quote_currency public.currency_code not null,
  rate numeric(18,8) not null check(rate > 0),
  source text,
  fetched_at timestamptz not null default now(),
  unique(base_currency,quote_currency,fetched_at)
);

-- Enable RLS now; policies should be reviewed and expanded during integration.
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.stores enable row level security;
alter table public.store_categories enable row level security;
alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.favorites enable row level security;
alter table public.store_follows enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.exchange_rates enable row level security;

-- Starter policies: public can read active categories, published listings and exchange rates.
create policy "active categories are readable" on public.categories for select using (is_active = true);
create policy "published listings are readable" on public.listings for select using (status = 'published' or owner_id = auth.uid());
create policy "owners insert listings" on public.listings for insert with check (owner_id = auth.uid());
create policy "owners update listings" on public.listings for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete listings" on public.listings for delete using (owner_id = auth.uid());
create policy "profiles readable" on public.profiles for select using (true);
create policy "users create own profile" on public.profiles for insert with check (id = auth.uid());
create policy "users update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "exchange rates readable" on public.exchange_rates for select using (true);
create policy "users manage own favorites" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "users manage own follows" on public.store_follows for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "store owner read and update" on public.stores for select using (true);
create policy "store owner insert" on public.stores for insert with check (owner_id = auth.uid());
create policy "store owner update" on public.stores for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "store category readable" on public.store_categories for select using (true);
create policy "store owner manages categories" on public.store_categories for all using (exists(select 1 from public.stores s where s.id=store_id and s.owner_id=auth.uid())) with check (exists(select 1 from public.stores s where s.id=store_id and s.owner_id=auth.uid()));
create policy "listing images readable for published listings or owner" on public.listing_images for select using (exists(select 1 from public.listings l where l.id=listing_id and (l.status='published' or l.owner_id=auth.uid())));
create policy "listing owner manages images" on public.listing_images for all using (exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid())) with check (exists(select 1 from public.listings l where l.id=listing_id and l.owner_id=auth.uid()));
create policy "participants read conversations" on public.conversations for select using (buyer_id=auth.uid() or seller_id=auth.uid());
create policy "buyer starts conversation" on public.conversations for insert with check (buyer_id=auth.uid());
create policy "participants read messages" on public.messages for select using (exists(select 1 from public.conversations c where c.id=conversation_id and (c.buyer_id=auth.uid() or c.seller_id=auth.uid())));
create policy "participants send messages" on public.messages for insert with check (sender_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and (c.buyer_id=auth.uid() or c.seller_id=auth.uid())));
create policy "users create reports" on public.reports for insert with check (reporter_id=auth.uid());
create policy "reporters read own reports" on public.reports for select using (reporter_id=auth.uid());

insert into public.categories(id,name_vi,icon,sort_order) values
('market','Chợ Việt Macao','🛍️',1),('news','Tin tức & Luật','⚖️',2),('food','Ẩm thực Việt','🍜',3),('housing','Tìm trọ','🏠',4),
('jobs','Việc làm','💼',5),('moving','Sửa chữa & Chuyển nhà','🚚',6),('shipping','Gửi đồ VN–MO','📦',7),('clearance','Thanh lý đồ','🏷️',8),
('travel','Vé máy bay','✈️',9),('beauty','Làm đẹp','💅',10),('tech','Công nghệ','💻',11),('health','Thuốc & Mỹ phẩm','💊',12),
('money','Gửi tiền','💰',13),('community','Rao vặt','📣',14),('wellness','Sức khỏe','❤️',15),('documents','Giấy tờ/DV','📄',16)
on conflict(id) do update set name_vi=excluded.name_vi,icon=excluded.icon,sort_order=excluded.sort_order;
