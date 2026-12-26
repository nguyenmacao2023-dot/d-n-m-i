-- Bot học từ chỗ quản trị viên sửa. Chạy sau quick_posts.sql.
-- Mỗi tin đăng từ Đăng nhanh ghi lại bản bot viết và bản đã đăng (không giữ số điện thoại).
create table public.quick_lessons (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  bot jsonb not null,
  final jsonb not null,
  changed boolean not null,
  check (pg_column_size(bot) + pg_column_size(final) < 20000)
);
alter table public.quick_lessons enable row level security;
revoke all on public.quick_lessons from anon, authenticated;
grant select on public.quick_lessons to service_role;

create function public.add_quick_lesson(p_bot jsonb, p_final jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  insert into public.quick_lessons (bot, final, changed) values (p_bot, p_final, p_bot is distinct from p_final);
end $$;

create function public.quick_lesson_stats() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  return (select jsonb_build_object('total', count(*), 'same', count(*) filter (where not changed)) from public.quick_lessons where created_at > now() - interval '30 days');
end $$;

revoke all on function public.add_quick_lesson(jsonb, jsonb), public.quick_lesson_stats() from public, anon;
grant execute on function public.add_quick_lesson(jsonb, jsonb), public.quick_lesson_stats() to authenticated;
