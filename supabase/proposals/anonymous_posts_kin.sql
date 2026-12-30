-- Bịt các chỗ người viết ẩn danh có thể bị lộ hoặc bị lợi dụng, tìm thấy khi soát anonymous_posts.sql ngày 30/12/2026. CHƯA áp dụng ở đâu.
-- Chạy SAU anonymous_posts.sql: trên Production chạy liền hai tệp; trên staging (đã có anonymous_posts.sql) chỉ chạy tệp này.
-- Hoàn tác: anonymous_posts_kin_rollback.sql. Kiểm thử: anonymous_posts_kin_test.sql.
-- 1. Bảng private.anon_authors (ai đứng sau nội dung ẩn danh) chưa bật RLS. Quyền của anon và authenticated đã thu hồi và lược đồ private
--    không mở ra API, nên chưa ai đọc được; bật thêm để một lệnh grant nhầm về sau cũng không làm lộ. Không có chính sách nào: chỉ các hàm
--    security definer (chủ bảng) đọc được.
-- 2. LỘ THẬT: mã chống gửi trùng (client_id) của bình luận ẩn danh được ghi vào post_comments, cột ai cũng đọc được. Ứng dụng chỉ đổi mã sau
--    khi gửi thành công, nên: gửi bình luận đứng tên, mất câu trả lời, tích "Bình luận ẩn danh" rồi gửi lại thì hai bình luận (một đứng tên,
--    một ẩn danh) mang cùng một mã, ai so cột client_id là biết cùng một người. Bản này cất mã vào private.anon_authors, cột client_id của
--    bình luận ẩn danh để trống, và dọn mã của các bình luận ẩn danh đã có. Gửi lại với mã của một bình luận đứng tên mình đã gửi thì trả về
--    chính bình luận đó, không sinh bình luận ẩn danh thứ hai.
--    Chiều ngược lại (ẩn danh trước, mất câu trả lời, bỏ tích rồi gửi lại) vẫn sinh thêm một bình luận đứng tên cùng nội dung: không còn mã
--    chung để so, nhưng hai câu giống hệt đứng cạnh nhau thì người đọc vẫn đoán được. Người viết thấy cả hai và xóa được một.
-- 3. Thư mục ảnh chung của tin ẩn danh không có hạn mức: mức 600 ảnh mỗi người chỉ đếm thư mục riêng. Thêm mức riêng cho thư mục chung:
--    mỗi người 120 ảnh, 40 ảnh mỗi giờ, đếm theo người tải lên (storage.objects.owner_id).
-- Những chỗ đã soát và KHÔNG sửa ở đây, ghi trong docs/KNOWN_ISSUES.md: xóa tài khoản làm bài ẩn danh biến mất cùng lúc; ảnh tin ẩn danh
-- không được dọn khi xóa tài khoản; quản trị viên tra người thật không cần báo cáo; tin "Cần tìm" ẩn danh không nhận được gợi ý tin.
begin;

-- ---------------------------------------------------------------- 1. RLS
alter table private.anon_authors enable row level security;

-- ---------------------------------------------------------------- 2. Mã chống gửi trùng nằm ở bảng riêng
alter table private.anon_authors add column client_id uuid;
update private.anon_authors a set client_id = c.client_id from public.post_comments c where a.kind = 'comment' and c.id = a.id and c.client_id is not null;
update public.post_comments set client_id = null where author_id = '00000000-0000-4000-8000-00000000a0a0' and client_id is not null;
create unique index anon_authors_client_idx on private.anon_authors (user_id, client_id) where client_id is not null;

create or replace function public.add_anon_comment(p_post uuid, p_parent uuid, p_content text, p_client uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid(); v_old uuid;
begin
  if auth.uid() is null or not private.can_view_post(p_post) then raise exception 'Không bình luận được' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bình luận đang trống' using errcode = '23514'; end if;
  if p_client is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_client::text, 0)); -- hai lần gửi lại cùng lúc không sinh hai bình luận
    select a.id into v_old from private.anon_authors a where a.kind = 'comment' and a.user_id = auth.uid() and a.client_id = p_client;
    if found then return v_old; end if;
    -- Lần gửi trước đã tới nơi dưới tên thật: trả về bình luận đó, không thêm bản ẩn danh mang cùng nội dung.
    select c.id into v_old from public.post_comments c where c.author_id = auth.uid() and c.client_id = p_client;
    if found then return v_old; end if;
  end if;
  -- Chỉ xét chặn với người đứng tên thật. Xét cả chủ bài ẩn danh thì chặn thử rồi bình luận là đoán ra họ.
  if exists (select 1 from (select p.author_id as o from public.posts p where p.id = p_post
      union all select c.author_id from public.post_comments c where c.id = p_parent) x
      where private.is_blocked(auth.uid(), x.o)) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  -- Ghi người thật trước, để bộ báo tin không báo cho chính người vừa viết.
  insert into private.anon_authors (kind, id, user_id, client_id) values ('comment', v_id, auth.uid(), p_client);
  insert into public.post_comments (id, post_id, author_id, parent_id, content)
    values (v_id, p_post, '00000000-0000-4000-8000-00000000a0a0', p_parent, btrim(p_content));
  return v_id;
end $$;

-- ---------------------------------------------------------------- 3. Hạn mức cho thư mục ảnh chung
create function private.can_upload_anon() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 120 and count(*) filter (where o.created_at > now() - interval '1 hour') < 40
  from storage.objects o where o.bucket_id = 'listing-images' and o.owner_id = auth.uid()::text
    and o.name collate "C" >= '00000000-0000-4000-8000-00000000a0a0/' and o.name collate "C" < '00000000-0000-4000-8000-00000000a0a00' -- '0' đứng ngay sau '/'
$$;
revoke execute on function private.can_upload_anon() from public, anon;
grant execute on function private.can_upload_anon() to authenticated;
create policy "anon listing images: quota" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'listing-images' or (storage.foldername(name))[1] is distinct from '00000000-0000-4000-8000-00000000a0a0' or (select private.can_upload_anon()));

commit;
