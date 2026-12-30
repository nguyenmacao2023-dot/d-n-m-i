-- Hoàn tác authors_private.sql: khách lại đọc được tên và vai trò của mọi thành viên như trước. Không mất dữ liệu.
begin;
drop policy "guests read profiles with public content" on public.profiles;
-- Bản ở 20261223000000_v17_avatars.sql.
create or replace view public.public_authors as
  select p.id, p.display_name, case when p.is_public or p.id = auth.uid() or (select private.is_admin()) then p.avatar_url end as avatar_url, p.is_public,
    coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role from public.profiles p;
drop function private.guest_sees_author(uuid);
commit;
