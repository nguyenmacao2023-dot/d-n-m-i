-- Giả lập phần Supabase có sẵn (auth, storage, vai trò) để thử trên Postgres thường. KHÔNG chạy trên Supabase.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email text, raw_app_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz not null default now());
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated;
-- Supabase mặc định cấp toàn quyền trên bảng mới trong public; giữ y như vậy để kiểm tra migration tự thu hồi.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
-- Kênh báo tức thì của Supabase Realtime, giả lập đủ để thử quyền.
create schema realtime;
create table realtime.messages (id bigint generated always as identity, topic text, extension text, payload jsonb, event text, private boolean);
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as $$
  insert into realtime.messages (payload, event, topic, private, extension) values ($1, $2, $3, $4, 'broadcast') $$;
alter table realtime.messages enable row level security;
grant usage on schema realtime to anon, authenticated; grant select, insert on realtime.messages to anon, authenticated;
-- pg_net, giả lập: chỉ ghi lại yêu cầu, không gửi đi đâu.
create schema net;
create table net.sent (id bigint generated always as identity, url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000) returns bigint language sql as $$
  insert into net.sent (url, body, headers) values ($1, $2, $4) returning id $$;
-- Cột của Supabase mà anonymous_posts.sql dùng tới: tài khoản chung "Người dùng ẩn danh" và người tải tệp lên.
alter table auth.users add column instance_id uuid, add column aud text, add column role text, add column created_at timestamptz, add column updated_at timestamptz;
alter table storage.objects add column owner_id text;
