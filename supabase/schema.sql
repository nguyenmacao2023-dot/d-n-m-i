-- =========================================================================
-- CHỢ TỐT MACAO v5 - COMPLETE SUPABASE (POSTGRESQL) DATABASE SCHEMA
-- Copy và chạy toàn bộ file này trong Supabase SQL Editor
-- =========================================================================

create extension if not exists "pgcrypto";

-- 1. ENUM TYPES
do $$ begin create type user_role as enum ('user', 'merchant', 'admin'); exception when duplicate_object then null; end $$;
do $$ begin create type order_status as enum ('pending', 'confirmed', 'preparing', 'delivering', 'completed', 'cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type listing_status as enum ('active', 'sold', 'hidden', 'pending_review'); exception when duplicate_object then null; end $$;

-- 2. PROFILES (Người dùng & Tiểu thương)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  role user_role not null default 'user',
  shop_name text,
  district text,
  avatar_url text,
  loyalty_points int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. CATEGORIES (16 danh mục chuẩn)
create table if not exists public.categories (
  id text primary key,
  name_vi text not null,
  name_zh text,
  icon text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 4. LISTINGS (Tin đăng Trang chủ / Chợ rao vặt)
create table if not exists public.listings (
  id text primary key default ('lst_' || substr(gen_random_uuid()::text, 1, 8)),
  seller_id uuid references public.profiles(id) on delete set null,
  seller_name text,
  category_id text references public.categories(id) on delete set null,
  title text not null,
  description text,
  price_mop numeric(12,2) not null default 0,
  origin text, -- VD: Vietnam, Macao, China...
  district text,
  condition text,
  images text[] default '{}',
  contact_phone text,
  status listing_status not null default 'active',
  views_count int not null default 0,
  likes_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. MARKET PRODUCTS (Sản phẩm Đi chợ Việt Online)
create table if not exists public.market_products (
  id text primary key default ('prd_' || substr(gen_random_uuid()::text, 1, 8)),
  category_id text references public.categories(id) on delete set null,
  name_vi text not null,
  name_zh text,
  unit text default 'kg',
  price_mop numeric(12,2) not null default 0,
  stock_qty int not null default 100,
  image_url text,
  prep_options jsonb default '[]'::jsonb,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. MARKET ORDERS (Đơn hàng đi chợ)
create table if not exists public.market_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null default ('ORD-' || to_char(now(),'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text,1,6))),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text,
  customer_phone text,
  delivery_address text,
  items jsonb not null default '[]'::jsonb,
  subtotal_mop numeric(12,2) not null default 0,
  discount_mop numeric(12,2) not null default 0,
  total_mop numeric(12,2) not null default 0,
  exchange_rate_vnd numeric(12,2),
  coupon_code text,
  note text,
  status order_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. MAP LOCATIONS (Điểm bản đồ GPS)
create table if not exists public.map_locations (
  id text primary key default ('loc_' || substr(gen_random_uuid()::text, 1, 8)),
  name text not null,
  category text,
  lat double precision not null,
  lng double precision not null,
  address text,
  phone text,
  description text,
  created_at timestamptz not null default now()
);

-- 8. BULLETIN POSTS & REVIEWS (Bản tin cộng đồng & Đánh giá sao)
create table if not exists public.bulletin_posts (
  id text primary key default ('blt_' || substr(gen_random_uuid()::text, 1, 8)),
  author_id uuid references public.profiles(id) on delete set null,
  author_name text,
  title text not null,
  content text not null,
  tag text,
  likes_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  target_type text not null, -- 'listing', 'product', 'shop', 'bulletin'
  target_id text not null,
  author_name text not null,
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- 9. NOTIFICATIONS (Thông báo Realtime cho Admin / Tiểu thương / User)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  target_role user_role default 'admin',
  recipient_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  entity_type text, -- 'order', 'listing', 'review', 'bulletin'
  entity_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. APP SETTINGS (Tỷ giá MOP->VND, mã giảm giá, cấu hình chung)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value) values
  ('exchange_rate', '{"mop_to_vnd": 3150}'::jsonb),
  ('coupons', '[{"code": "MACAO10", "discount_percent": 10}, {"code": "FREESHIP", "discount_mop": 20}]'::jsonb)
on conflict (key) do nothing;

-- =========================================================================
-- TRIGGERS: Tự động bắn thông báo cho Admin khi có đơn hàng hoặc tin đăng mới
-- =========================================================================
create or replace function public.notify_admin_new_order()
returns trigger language plpgsql as $$
begin
  insert into public.notifications (target_role, title, body, entity_type, entity_id)
  values (
    'admin',
    'Đơn hàng đi chợ mới (' || new.order_code || ')',
    coalesce(new.customer_name, 'Khách hàng') || ' vừa đặt đơn trị giá ' || new.total_mop || ' MOP.',
    'order',
    new.id::text
  );
  return new;
end;
$$;

drop trigger if exists trg_notify_admin_new_order on public.market_orders;
create trigger trg_notify_admin_new_order
after insert on public.market_orders
for each row execute function public.notify_admin_new_order();

create or replace function public.notify_admin_new_listing()
returns trigger language plpgsql as $$
begin
  insert into public.notifications (target_role, title, body, entity_type, entity_id)
  values (
    'admin',
    'Tin đăng mới: ' || new.title,
    coalesce(new.seller_name, 'Thành viên') || ' vừa đăng tin giá ' || new.price_mop || ' MOP.',
    'listing',
    new.id
  );
  return new;
end;
$$;

drop trigger if exists trg_notify_admin_new_listing on public.listings;
create trigger trg_notify_admin_new_listing
after insert on public.listings
for each row execute function public.notify_admin_new_listing();

-- Bật Realtime cho các bảng chính
alter publication supabase_realtime add table public.market_orders;
alter publication supabase_realtime add table public.listings;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.bulletin_posts;

-- Mở quyền đọc/ghi cơ bản cho bản chạy thử (có thể siết lại RLS theo auth.uid() khi chạy production)
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.listings enable row level security;
alter table public.market_products enable row level security;
alter table public.market_orders enable row level security;
alter table public.map_locations enable row level security;
alter table public.bulletin_posts enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.app_settings enable row level security;

create policy "allow_all_demo_profiles" on public.profiles for all using (true) with check (true);
create policy "allow_all_demo_categories" on public.categories for all using (true) with check (true);
create policy "allow_all_demo_listings" on public.listings for all using (true) with check (true);
create policy "allow_all_demo_products" on public.market_products for all using (true) with check (true);
create policy "allow_all_demo_orders" on public.market_orders for all using (true) with check (true);
create policy "allow_all_demo_locations" on public.map_locations for all using (true) with check (true);
create policy "allow_all_demo_bulletins" on public.bulletin_posts for all using (true) with check (true);
create policy "allow_all_demo_reviews" on public.reviews for all using (true) with check (true);
create policy "allow_all_demo_notifications" on public.notifications for all using (true) with check (true);
create policy "allow_all_demo_settings" on public.app_settings for all using (true) with check (true);


-- =========================================================================
-- CHỢ TỐT MACAO v7: ĐĂNG KÝ / ĐĂNG NHẬP 3 DÒNG, ONLINE PRESENCE & TƯƠNG TÁC
-- =========================================================================

-- Bảng tài khoản đăng nhập đơn giản (username, password, display_name, role, is_online, shop_name)
create table if not exists public.app_accounts (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null, -- lưu demo/hash đơn giản để chạy thử ngay
  display_name text not null,
  shop_name text,
  role user_role not null default 'user',
  merchant_status text not null default 'none', -- 'none' | 'pending' | 'approved' | 'rejected'
  is_online boolean not null default false,
  last_seen_at timestamptz default now(),
  created_at timestamptz not null default now()
);

alter table public.app_accounts enable row level security;
drop policy if exists "allow_all_demo_accounts" on public.app_accounts;
create policy "allow_all_demo_accounts" on public.app_accounts for all using (true) with check (true);

-- Bật realtime cho app_accounts để ai đang online đều hiện rõ ở trang chủ
do $$ begin
  alter publication supabase_realtime add table public.app_accounts;
exception when duplicate_object then null; end $$;

-- Seed 3 tài khoản thương gia có sẵn trên web + 2 tài khoản Admin
insert into public.app_accounts (username, password_hash, display_name, shop_name, role, merchant_status, is_online) values
  ('thuonggia1', '123456', 'Cô Tư Rau Củ', 'Gian 1: Sạp Rau Củ & Trứng Taipa', 'merchant', 'approved', true),
  ('thuonggia2', '123456', 'Anh Minh Thịt Tươi', 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', 'merchant', 'approved', true),
  ('thuonggia3', '123456', 'Chị Lan Hải Sản', 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', 'merchant', 'approved', true),
  ('admin1', 'admin123', 'Admin Tổng (Quản lý 1)', null, 'admin', 'approved', true),
  ('admin2', 'admin123', 'Admin Phó (Quản lý 2)', null, 'admin', 'approved', false)
on conflict (username) do nothing;

-- Trigger: Khi có người đăng ký thương gia -> tự bắn thông báo cho Admin
create or replace function public.notify_admin_merchant_register()
returns trigger language plpgsql as $$
begin
  if new.role = 'merchant' and new.merchant_status = 'pending' then
    insert into public.notifications (target_role, title, body, entity_type, entity_id)
    values (
      'admin',
      'Đăng ký thương gia mới: ' || new.display_name,
      'Tài khoản @' || new.username || ' vừa gửi yêu cầu mở gian hàng ' || coalesce(new.shop_name, '(chưa đặt tên)'),
      'merchant_register',
      new.id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_admin_merchant_register on public.app_accounts;
create trigger trg_notify_admin_merchant_register
after insert on public.app_accounts
for each row execute function public.notify_admin_merchant_register();
