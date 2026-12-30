-- Khách chưa đăng nhập không còn đọc được tên và vai trò của MỌI thành viên. CHƯA áp dụng ở đâu.
-- Hoàn tác: authors_private_rollback.sql. Kiểm thử: authors_private_test.sql.
-- Trước bản này: view public.public_authors trả tên hiển thị và vai trò của mọi tài khoản cho bất kỳ ai có khóa công khai của web,
-- kể cả hồ sơ riêng tư và người chưa từng đăng gì; bảng profiles thì cho khách đọc mọi hồ sơ công khai (mặc định là công khai).
-- Tên lấy từ Google/Facebook thường là tên thật, nên một câu hỏi "?select=display_name,role" là ra danh sách thành viên.
-- Khách thật sự cần gì: tên cạnh bài viết, bình luận và tin đăng trên các trang công khai, trang hồ sơ của người có nội dung công khai,
-- và tên tác giả trong thẻ chia sẻ (api/page.mjs). Chỉ vậy.
-- Bản này, CHỈ với khách (vai trò anon):
--   * Thấy tên, ảnh, vai trò của một thành viên khi hồ sơ người đó CÔNG KHAI và người đó đang có nội dung khách xem được:
--     tin đang đăng, bài cộng đồng công khai, bình luận dưới bài khách xem được, hoặc cửa hàng không bị ẩn.
--   * Còn lại (hồ sơ riêng tư, hoặc chưa có nội dung công khai): dòng vẫn có nhưng tên và ảnh trống, vai trò ghi 'user'.
--     Ứng dụng sẵn có chữ thay thế "Thành viên" ở mọi chỗ đọc tên. Giữ dòng để các câu hỏi lồng nhau và view feed_items không đổi số dòng.
--   * Bảng profiles: khách chỉ đọc được hồ sơ của đúng những người trên (trước là mọi hồ sơ công khai).
-- Người đã đăng nhập, quản trị viên, máy chủ và các hàm security definer (lời thông báo đẩy, my_offers…) thấy y như cũ:
-- trong view, current_user là vai trò đang hỏi; trong hàm security definer nó là chủ hàm, nên các hàm đó không bị che.
-- Hệ quả cần biết: người để hồ sơ riêng tư mà đăng tin rao thì khách thấy tin dưới tên "Thành viên"; đăng nhập rồi mới thấy tên.
-- Mã số (id) tài khoản và cờ is_public vẫn đọc được qua view: chúng vốn nằm trên mọi bài, mọi tin, và không nói lên ai là ai.
begin;

create function private.guest_sees_author(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_id and p.is_public) and (
    exists (select 1 from public.listings l where l.owner_id = p_id and l.status = 'published' and not l.is_hidden)
    or exists (select 1 from public.posts x where x.author_id = p_id and x.post_type = 'community' and x.status = 'published' and x.visibility = 'public')
    or exists (select 1 from public.stores s where s.owner_id = p_id and not s.is_hidden)
    -- Bình luận dưới bài khách xem được: bài công khai của hồ sơ công khai, hoặc bài của một tin đang hiện.
    or exists (select 1 from public.post_comments c join public.posts x on x.id = c.post_id
      where c.author_id = p_id and c.status = 'published' and x.status = 'published' and case
        when x.post_type = 'listing' then exists (select 1 from public.listings l where l.id = x.listing_id and l.status = 'published' and not l.is_hidden)
        else x.visibility = 'public' and exists (select 1 from public.profiles a where a.id = x.author_id and a.is_public) end))
$$;
-- View và chính sách gọi hàm bằng quyền người hỏi, nên khách phải gọi được. Hàm chỉ trả có/không, điều mà khách tự thấy trên trang công khai.
revoke execute on function private.guest_sees_author(uuid) from public;
grant execute on function private.guest_sees_author(uuid) to anon, authenticated;

-- Như bản ở 20261223000000_v17_avatars.sql, thêm phần che với khách. Tên cột và kiểu giữ nguyên.
create or replace view public.public_authors as
  select p.id,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then p.display_name end as display_name,
    case when (p.is_public or p.id = auth.uid() or (select private.is_admin())) and (current_user <> 'anon' or private.guest_sees_author(p.id)) then p.avatar_url end as avatar_url,
    p.is_public,
    case when current_user <> 'anon' or private.guest_sees_author(p.id) then coalesce((select max(r.role) from public.user_roles r where r.user_id = p.id), 'user') else 'user' end as role
  from public.profiles p;

-- Chính sách hạn chế chỉ áp cho anon: cộng thêm điều kiện vào chính sách đọc sẵn có, không đụng tới người đã đăng nhập.
create policy "guests read profiles with public content" on public.profiles as restrictive for select to anon using (private.guest_sees_author(id));

commit;
