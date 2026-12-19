-- =========================================================================
-- CHỢ TỐT MACAO - COMPLETE SUPABASE (POSTGRESQL) DATABASE SCHEMA (V2)
-- Chạy toàn bộ 1 lần trong Supabase SQL Editor
-- =========================================================================

create extension if not exists "pgcrypto";

-- 1. ENUM TYPES (an toàn nếu đã tồn tại)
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

-- 3. CATEGORIES (Danh mục chuẩn)
create table if not exists public.categories (
  id text primary key,
  name_vi text not null,
  name_zh text,
  icon text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (id, name_vi, name_zh, icon, sort_order) values
  ('cho_viet', 'Đi Chợ Việt & Đồ Tươi', '越南市集與生鮮', '🥬', 1),
  ('an_uong', 'Đồ Ăn & Thức Uống', '美食與飲品', '🍜', 2),
  ('thoi_trang', 'Thời Trang & Phụ Kiện', '服飾與配件', '👕', 3),
  ('dien_tu', 'Điện Tử & Điện Thoại', '電子產品與手機', '📱', 4),
  ('nha_cua', 'Đồ Gia Dụng & Nội Thất', '家居與傢俱', '🏠', 5),
  ('viec_lam', 'Việc Làm Macao', '澳門招聘', '💼', 6),
  ('thue_nha', 'Nhà Trọ & Thuê Phòng', '租屋與合租', '🔑', 7),
  ('dich_vu', 'Dịch Vụ & Vận Chuyển', '服務與物流', '🚚', 8)
on conflict (id) do nothing;

-- 4. LISTINGS (Tin đăng Trang chủ / Chợ rao vặt)
create table if not exists public.listings (
  id text primary key default ('lst_' || substr(gen_random_uuid()::text, 1, 8)),
  seller_id uuid references public.profiles(id) on delete set null,
  seller_name text,
  category_id text references public.categories(id) on delete set null,
  title text not null,
  description text,
  price_mop numeric(12,2) not null default 0,
  origin text,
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
  shop_name text,
  merchant_username text,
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

alter table public.market_products
  add column if not exists shop_name text,
  add column if not exists merchant_username text;

-- 6. MARKET ORDERS (Đơn hàng đi chợ)
create table if not exists public.market_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null default ('ORD-' || to_char(now(),'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text,1,6))),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text,
  customer_phone text,
  delivery_address text,
  shop_name text,
  merchant_username text,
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

alter table public.market_orders
  add column if not exists shop_name text,
  add column if not exists merchant_username text;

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
  target_type text not null,
  target_id text not null,
  author_name text not null,
  rating int check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- 9. NOTIFICATIONS (Thông báo Realtime cho Tiểu thương & Admin)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  target_role text default 'merchant',
  recipient_id uuid references public.profiles(id) on delete cascade,
  recipient_username text,
  shop_name text,
  title text not null,
  body text not null,
  entity_type text,
  entity_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications
  alter column target_role type text using target_role::text,
  add column if not exists recipient_username text,
  add column if not exists shop_name text;

-- 10. APP SETTINGS (Tỷ giá MOP->VND, mã giảm giá, cấu hình chung)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value) values
  ('exchange_rate', '{"mop_to_vnd": 3160}'::jsonb),
  ('coupons', '[{"code": "MACAO10", "discount_percent": 10}, {"code": "FREESHIP", "discount_mop": 20}]'::jsonb)
on conflict (key) do nothing;

-- 11. APP ACCOUNTS (Đăng ký / đăng nhập, online presence & thương gia)
create table if not exists public.app_accounts (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null,
  display_name text not null,
  shop_name text,
  role text not null default 'user',
  merchant_status text not null default 'none',
  is_online boolean not null default false,
  last_seen_at timestamptz default now(),
  created_at timestamptz not null default now()
);

alter table public.app_accounts
  alter column role type text using role::text;

insert into public.app_accounts (username, password_hash, display_name, shop_name, role, merchant_status, is_online) values
  ('thuonggia1', '123456', 'Cô Tư Rau Củ', 'Gian 1: Sạp Rau Củ & Trứng Taipa', 'merchant', 'approved', true),
  ('thuonggia2', '123456', 'Anh Minh Thịt Tươi', 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', 'merchant', 'approved', true),
  ('thuonggia3', '123456', 'Chị Lan Hải Sản', 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', 'merchant', 'approved', true),
  ('admin1', 'admin123', 'Admin Tổng (Quản lý 1)', null, 'admin', 'approved', true),
  ('admin2', 'admin123', 'Admin Phó (Quản lý 2)', null, 'admin', 'approved', false)
on conflict (username) do nothing;

-- =========================================================================
-- TRIGGERS: Tự động bắn thông báo cho Tiểu thương & Admin khi có đơn mới
-- =========================================================================
create or replace function public.notify_admin_new_order()
returns trigger language plpgsql as $$
begin
  if new.merchant_username is not null or new.shop_name is not null then
    insert into public.notifications (
      target_role,
      recipient_username,
      shop_name,
      title,
      body,
      entity_type,
      entity_id
    )
    values (
      'merchant',
      new.merchant_username,
      new.shop_name,
      'Đơn hàng mới (' || new.order_code || ') - ' || coalesce(new.shop_name, 'Gian hàng'),
      coalesce(new.customer_name, 'Khách hàng') || ' vừa đặt đơn trị giá ' || new.total_mop || ' MOP.',
      'order',
      new.id::text
    );
  end if;

  insert into public.notifications (
    target_role,
    recipient_username,
    shop_name,
    title,
    body,
    entity_type,
    entity_id
  )
  values (
    'admin',
    new.merchant_username,
    new.shop_name,
    'Đơn hàng đi chợ mới (' || new.order_code || ')',
    coalesce(new.customer_name, 'Khách hàng') || ' vừa đặt đơn trị giá ' || new.total_mop || ' MOP cho ' || coalesce(new.shop_name, 'gian hàng') || '.',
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

-- =========================================================================
-- REALTIME (Bỏ qua an toàn nếu bảng đã có trong publication)
-- =========================================================================
do $$ begin alter publication supabase_realtime add table public.market_orders; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.listings; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.bulletin_posts; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.app_accounts; exception when duplicate_object then null; end $$;

-- =========================================================================
-- ROW LEVEL SECURITY & GRANTS
-- =========================================================================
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
alter table public.app_accounts enable row level security;

drop policy if exists "allow_all_demo_profiles" on public.profiles;
create policy "allow_all_demo_profiles" on public.profiles for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_categories" on public.categories;
create policy "allow_all_demo_categories" on public.categories for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_listings" on public.listings;
create policy "allow_all_demo_listings" on public.listings for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_products" on public.market_products;
create policy "allow_all_demo_products" on public.market_products for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_orders" on public.market_orders;
create policy "allow_all_demo_orders" on public.market_orders for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_locations" on public.map_locations;
create policy "allow_all_demo_locations" on public.map_locations for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_bulletins" on public.bulletin_posts;
create policy "allow_all_demo_bulletins" on public.bulletin_posts for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_reviews" on public.reviews;
create policy "allow_all_demo_reviews" on public.reviews for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_notifications" on public.notifications;
create policy "allow_all_demo_notifications" on public.notifications for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_settings" on public.app_settings;
create policy "allow_all_demo_settings" on public.app_settings for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_accounts" on public.app_accounts;
create policy "allow_all_demo_accounts" on public.app_accounts for all to public using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- =========================================================================
-- 12. SOCIAL LIKES & COMMENTS (Đồng bộ thả tim & bình luận thực tế)
-- =========================================================================
create table if not exists public.social_likes (
  id uuid primary key default gen_random_uuid(),
  target_id text not null,
  username text not null default 'guest',
  created_at timestamptz not null default now(),
  unique(target_id, username)
);

create table if not exists public.social_comments (
  id uuid primary key default gen_random_uuid(),
  target_id text not null,
  author_name text not null default 'Thành viên',
  username text default 'guest',
  content text not null,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- 13. FLASH SALES (Xả hàng giờ vàng & giữ suất realtime)
-- =========================================================================
create table if not exists public.flash_sales (
  id text primary key default ('fs_' || substr(gen_random_uuid()::text, 1, 8)),
  name text not null,
  stall_name text not null,
  merchant_username text,
  old_price numeric(12,2) not null default 0,
  new_price numeric(12,2) not null default 0,
  total_slots int not null default 5,
  claimed_slots int not null default 0,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- 14. FRESH DISHES (Món mới ra lò trong ngày)
-- =========================================================================
create table if not exists public.fresh_dishes (
  id text primary key default ('fd_' || substr(gen_random_uuid()::text, 1, 8)),
  name text not null,
  stall_name text not null,
  merchant_username text,
  price_mop numeric(12,2) not null default 0,
  image_url text,
  time_label text default 'Vừa lên',
  created_at timestamptz not null default now()
);

-- =========================================================================
-- 15. STALLS (10 gian hàng chợ Việt)
-- =========================================================================
create table if not exists public.stalls (
  id text primary key,
  name text not null,
  merchant_username text,
  area text,
  hours text,
  badge text,
  summary text,
  is_open boolean not null default true,
  notice text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.stalls (id, name, merchant_username, area, hours, badge, summary) values
  ('stall-rau', 'Gian 1: Sạp Rau Củ & Trứng Taipa', 'thuonggia1', 'Taipa', '07:00 – 22:30', 'Rau sạch & Trứng', 'Rau muống, cải ngọt, bí xanh, cà chua, trứng gà ta & trứng vịt lộn.'),
  ('stall-thit', 'Gian 2: Sạp Thịt & Gia Cầm Tam Trản', 'thuonggia2', 'Bán đảo Macao', '06:30 – 21:30', 'Thịt nóng mỗi sáng', 'Ba chỉ heo rút sườn, gà ta thả vườn, sườn non & thịt băm tươi.'),
  ('stall-haisan', 'Gian 3: Sạp Hải Sản & Đồ Tươi Cotai', 'thuonggia3', 'Cotai', '08:00 – 23:00', 'Tươi sống & Combo', 'Cá lóc đồng, tôm sú, ốc hương xào bơ tỏi & combo bữa cơm gia đình.')
on conflict (id) do nothing;

-- =========================================================================
-- REALTIME & RLS CHO CÁC BẢNG MỚI
-- =========================================================================
do $$ begin alter publication supabase_realtime add table public.social_likes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.social_comments; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.flash_sales; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.fresh_dishes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.stalls; exception when duplicate_object then null; end $$;

alter table public.social_likes enable row level security;
alter table public.social_comments enable row level security;
alter table public.flash_sales enable row level security;
alter table public.fresh_dishes enable row level security;
alter table public.stalls enable row level security;

drop policy if exists "allow_all_demo_social_likes" on public.social_likes;
create policy "allow_all_demo_social_likes" on public.social_likes for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_social_comments" on public.social_comments;
create policy "allow_all_demo_social_comments" on public.social_comments for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_flash_sales" on public.flash_sales;
create policy "allow_all_demo_flash_sales" on public.flash_sales for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_fresh_dishes" on public.fresh_dishes;
create policy "allow_all_demo_fresh_dishes" on public.fresh_dishes for all to public using (true) with check (true);

drop policy if exists "allow_all_demo_stalls" on public.stalls;
create policy "allow_all_demo_stalls" on public.stalls for all to public using (true) with check (true);

grant select, insert, update, delete on public.social_likes, public.social_comments, public.flash_sales, public.fresh_dishes, public.stalls to anon, authenticated;
