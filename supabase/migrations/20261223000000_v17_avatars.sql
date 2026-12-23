-- Ảnh đại diện của thành viên. Cột profiles.avatar_url đã có từ đầu nhưng chưa dùng. Tệp nằm trong bucket listing-images, thư mục của chính người đó,
-- nên giới hạn tải lên và việc dọn ảnh khi xóa tài khoản đã áp dụng sẵn. Chỉ thêm ràng buộc, không xóa dữ liệu.
begin;

-- Chỉ nhận ảnh trong thư mục của chính mình, không nhận đường dẫn ra ngoài hay ảnh của người khác.
alter table public.profiles add constraint profile_avatar_own check (avatar_url ~ ('^' || id::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$'));

-- Hồ sơ riêng tư: người khác thấy tên như cũ nhưng không thấy ảnh.
create or replace view public.public_authors as
  select p.id, p.display_name, case when p.is_public or p.id = auth.uid() or (select private.is_admin()) then p.avatar_url end as avatar_url, p.is_public,
    coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') as role from public.profiles p;

-- Quản trị viên gỡ được ảnh không phù hợp. Ảnh gỡ rồi thì không có chiều ngược lại.
create or replace function public.moderate_content(p_type text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_status public.content_status := case when p_hidden then 'hidden' else 'published' end;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  case p_type
    when 'post' then update public.posts set status = v_status where id = p_id and post_type = 'community' and status <> 'deleted';
    when 'comment' then update public.post_comments set status = v_status where id = p_id and status <> 'deleted';
    when 'listing' then update public.listings set is_hidden = p_hidden where id = p_id;
    when 'store' then
      update public.listings set is_hidden = p_hidden where store_id = p_id; -- tin của cửa hàng ẩn và hiện theo cửa hàng
      update public.stores set is_hidden = p_hidden where id = p_id;
    when 'avatar' then update public.profiles set avatar_url = null where id = p_id and p_hidden;
    else raise exception 'Loại nội dung không hợp lệ' using errcode = '22023';
  end case;
  if not found then raise exception 'Không tìm thấy nội dung' using errcode = 'P0002'; end if;
end $$;

commit;
