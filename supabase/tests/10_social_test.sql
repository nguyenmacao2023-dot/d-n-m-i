-- Kiểm thử quyền bằng tài khoản giả: A, B, C (người dùng), P (hồ sơ riêng tư), M (quản trị viên), khách.
\set ON_ERROR_STOP on
set client_min_messages = notice;
create schema t; grant usage on schema t to anon, authenticated;
create table t.log (ok boolean, name text); grant all on t.log to anon, authenticated;
create function t.id(k text) returns uuid language sql immutable as $$ select md5(k)::uuid $$;
create function t.login(k text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', case when k = 'guest' then '' else t.id(k)::text end, false);
  perform set_config('role', case when k = 'guest' then 'anon' else 'authenticated' end, false); end $$;
create function t.is(p_name text, p_ok boolean) returns void language sql as $$ insert into t.log values (coalesce(p_ok, false), p_name) $$;
-- Lệnh phải bị từ chối hoặc không tác động dòng nào.
create function t.denied(p_name text, p_sql text) returns void language plpgsql as $$ declare n int; begin
  begin execute p_sql; get diagnostics n = row_count; exception when others then n := 0; end;
  perform t.is(p_name, n = 0); end $$;
create function t.allowed(p_name text, p_sql text) returns void language plpgsql as $$ declare n int; begin
  begin execute p_sql; get diagnostics n = row_count; exception when others then n := 0; raise notice '%: %', p_name, sqlerrm; end;
  perform t.is(p_name, n > 0); end $$;
grant execute on all functions in schema t to anon, authenticated;

insert into auth.users select t.id(k) from unnest(array['A','B','C','P','M']) k;
insert into public.user_roles values (t.id('M'), 'admin'), (t.id('B'), 'merchant');
update public.profiles set phone = '+853 0000 0001', display_name = 'P' where id = t.id('P');

-- Tạo dữ liệu bằng chính quyền người dùng
select t.login('A');
select t.allowed('A tạo bài công khai', $$insert into public.posts (author_id, topic, content, client_id) values (t.id('A'), 'share', 'bài A', t.id('cid'))$$);
select t.denied('gửi trùng client_id', $$insert into public.posts (author_id, topic, content, client_id) values (t.id('A'), 'share', 'bài A', t.id('cid'))$$);
select t.allowed('A tạo bài followers', $$insert into public.posts (author_id, topic, content, visibility) values (t.id('A'), 'share', 'chỉ follower', 'followers')$$);
select t.allowed('A tạo bài private', $$insert into public.posts (author_id, topic, content, visibility) values (t.id('A'), 'share', 'riêng', 'private')$$);
select t.denied('A giả danh B', $$insert into public.posts (author_id, topic, content) values (t.id('B'), 'share', 'x')$$);
select t.denied('bài quá 2000 ký tự', $$insert into public.posts (author_id, topic, content) values (t.id('A'), 'share', repeat('x', 2001))$$);
select t.denied('A tự đặt like_count', $$insert into public.posts (author_id, topic, content, like_count) values (t.id('A'), 'share', 'x', 999)$$);
select t.denied('A tự tạo bài loại listing', $$insert into public.posts (author_id, post_type, listing_id) values (t.id('A'), 'listing', t.id('L1'))$$);
select t.allowed('A đăng tin', $$insert into public.listings (owner_id, category_id, title, price, status) values (t.id('A'), 'cong-nghe', 'Điện thoại', 2300, 'published')$$);
select t.allowed('A lưu tin nháp', $$insert into public.listings (owner_id, category_id, title, price, status) values (t.id('A'), 'cong-nghe', 'Nháp', 1, 'draft')$$);
select t.denied('A tự gỡ cờ ẩn', $$update public.listings set is_hidden = false$$);
select t.login('P');
select t.allowed('P chuyển riêng tư', $$update public.profiles set is_public = false where id = t.id('P')$$);
select t.allowed('P đăng bài', $$insert into public.posts (author_id, topic, content) values (t.id('P'), 'share', 'bài P')$$);
select t.is('P đọc được số của mình', (select phone from public.get_my_contact()) = '+853 0000 0001');

-- Khách
select t.login('guest');
select t.is('khách chỉ thấy 2 mục (1 bài, 1 tin)', (select count(*) from public.posts) = 2);
select t.is('dòng tin có giá từ listings', (select price from public.feed_items where post_type = 'listing') = 2300);
select t.is('khách không thấy hồ sơ riêng tư', not exists (select 1 from public.profiles where id = t.id('P')));
select t.denied('khách không đọc được số điện thoại', $$select phone from public.profiles$$);
select t.denied('khách không đăng bài', $$insert into public.posts (author_id, topic, content) values (t.id('A'), 'share', 'x')$$);
select t.denied('khách không đọc báo cáo', $$select * from public.reports$$);
select t.denied('khách không đọc thông báo', $$select * from public.notifications$$);

-- B: tương tác
select t.login('B');
select t.is('B chưa thấy bài followers/private', (select count(*) from public.posts where author_id = t.id('A') and post_type = 'community') = 1);
select t.denied('B không đọc số điện thoại', $$select phone from public.profiles$$);
select t.allowed('B thích', $$insert into public.post_likes (post_id, user_id) select id, t.id('B') from public.posts where content = 'bài A'$$);
select t.denied('B thích lần hai', $$insert into public.post_likes (post_id, user_id) select id, t.id('B') from public.posts where content = 'bài A'$$);
select t.denied('B thích hộ C', $$insert into public.post_likes (post_id, user_id) select id, t.id('C') from public.posts where content = 'bài A'$$);
select t.denied('không thích tin qua post_likes', $$insert into public.post_likes (post_id, user_id) select id, t.id('B') from public.posts where post_type = 'listing'$$);
select t.allowed('B yêu thích tin', $$insert into public.favorites (user_id, listing_id) select t.id('B'), id from public.listings$$);
select t.is('số thích đúng', (select sum(like_count) from public.feed_items) = 2);
select t.denied('B tự theo dõi mình', $$insert into public.user_follows values (t.id('B'), t.id('B'))$$);
select t.denied('B không theo dõi hồ sơ riêng tư', $$insert into public.user_follows (follower_id, following_id) values (t.id('B'), t.id('P'))$$);
select t.allowed('B theo dõi A', $$insert into public.user_follows (follower_id, following_id) values (t.id('B'), t.id('A'))$$);
select t.denied('theo dõi trùng', $$insert into public.user_follows (follower_id, following_id) values (t.id('B'), t.id('A'))$$);
select t.is('B thấy bài followers, vẫn không thấy private', (select count(*) from public.posts where author_id = t.id('A') and post_type = 'community') = 2);
select t.allowed('B bình luận', $$insert into public.post_comments (post_id, author_id, content) select id, t.id('B'), 'bình luận B' from public.posts where content = 'bài A'$$);
select t.denied('bình luận trống', $$insert into public.post_comments (post_id, author_id, content) select id, t.id('B'), '   ' from public.posts where content = 'bài A'$$);
select t.denied('B sửa bài A', $$update public.posts set content = 'hack' where author_id = t.id('A')$$);
select t.denied('B xóa bài A', $$delete from public.posts where author_id = t.id('A')$$);
select t.denied('B sửa hồ sơ A', $$update public.profiles set display_name = 'hack' where id = t.id('A')$$);
select t.denied('B tự thêm quyền admin', $$insert into public.user_roles values (t.id('B'), 'admin')$$);
select t.denied('B tự tăng follower', $$update public.profiles set follower_count = 9999 where id = t.id('B')$$);
select t.denied('B gọi kiểm duyệt', $$select public.moderate_content('post', id, true) from public.posts where content = 'bài A'$$);
select t.denied('B tạo thông báo giả', $$insert into public.notifications (recipient_id, actor_id, type) values (t.id('A'), t.id('B'), 'follow')$$);
select t.allowed('B báo cáo bài A', $$insert into public.reports (reporter_id, target_type, target_id, reason) select t.id('B'), 'post', id, 'spam' from public.posts where content = 'bài A'$$);
select t.denied('báo cáo trùng', $$insert into public.reports (reporter_id, target_type, target_id, reason) select t.id('B'), 'post', id, 'spam' from public.posts where content = 'bài A'$$);
select t.denied('B tự đóng báo cáo', $$update public.reports set status = 'resolved'$$);
select t.denied('lý do khác phải có chi tiết', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('B'), 'profile', t.id('A'), 'other')$$);
select t.allowed('B tạo cửa hàng', $$insert into public.stores (owner_id, name) values (t.id('B'), 'Quán B')$$);
select t.denied('B tự xác minh cửa hàng', $$update public.stores set is_verified = true$$);

select t.allowed('B đăng tin vào cửa hàng mình', $$insert into public.listings (owner_id, store_id, category_id, title, price, status) select t.id('B'), id, 'cong-nghe', 'nháp B', 1, 'draft' from public.stores$$);

-- C: trả lời, người ngoài
select t.login('C');
select t.denied('C gắn tin vào cửa hàng B', $$insert into public.listings (owner_id, store_id, category_id, title, price, status) select t.id('C'), id, 'cong-nghe', 'giả', 1, 'draft' from public.stores$$);
select t.allowed('C trả lời B', $$insert into public.post_comments (post_id, author_id, parent_id, content) select post_id, t.id('C'), id, 'trả lời C' from public.post_comments where content = 'bình luận B'$$);
select t.denied('không có tầng thứ ba', $$insert into public.post_comments (post_id, author_id, parent_id, content) select post_id, t.id('C'), id, 'x' from public.post_comments where content = 'trả lời C'$$);
select t.denied('C sửa bình luận B', $$update public.post_comments set content = 'hack' where author_id = t.id('B')$$);
select t.denied('C xóa bình luận B', $$select public.delete_comment(id) from public.post_comments where author_id = t.id('B')$$);
select t.denied('C đọc báo cáo của B', $$select * from public.reports$$);
select t.is('C không thấy lượt thích của B', not exists (select 1 from public.post_likes));

-- Thông báo
select t.login('A');
select t.is('A nhận like, follow, comment, comment', (select array_agg(type::text order by type::text) from public.notifications) = array['comment', 'comment', 'follow', 'like']);
select t.allowed('A đánh dấu đã đọc', $$update public.notifications set read_at = now() where type = 'like'$$);
select t.denied('A không sửa nội dung thông báo', $$update public.notifications set actor_id = t.id('C')$$);
select t.denied('A tự báo cáo mình', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('A'), 'profile', t.id('A'), 'spam')$$);
select t.allowed('A sửa bài mình', $$update public.posts set content = 'bài A' || '!' where content = 'bài A'$$);
select t.is('có dấu đã sửa', (select edited_at is not null from public.posts where content = 'bài A!'));
select t.is('số đếm A đúng', (select follower_count from public.profiles where id = t.id('A')) = 1 and (select comment_count from public.posts where content = 'bài A!') = 2);
select t.login('B');
select t.is('B nhận 1 trả lời, không đọc thông báo của A', (select array_agg(type::text) from public.notifications) = array['reply']);
select t.allowed('B xóa bình luận mình', $$select public.delete_comment(id) from public.post_comments where content = 'bình luận B'$$);
select t.is('còn dòng trống và câu trả lời', (select count(*) from public.post_comments) = 2 and (select content from public.post_comments where status = 'deleted') = '');
select t.allowed('B bỏ thích', $$delete from public.post_likes$$);
select t.is('số thích và bình luận giảm', (select like_count = 0 and comment_count = 1 from public.posts where content = 'bài A!'));

-- Storage
select t.login('A');
select t.allowed('A tải ảnh vào thư mục mình', $$insert into storage.objects (bucket_id, name) values ('post-images', t.id('A') || '/1.jpg')$$);
select t.denied('A tải vào thư mục B', $$insert into storage.objects (bucket_id, name) values ('post-images', t.id('B') || '/1.jpg')$$);
select t.allowed('A gắn ảnh vào bài private', $$insert into public.post_media (post_id, storage_path, sort_order) select id, t.id('A') || '/1.jpg', 0 from public.posts where content = 'riêng'$$);
select t.denied('ảnh thứ năm', $$insert into public.post_media (post_id, storage_path, sort_order) select id, t.id('A') || '/5.jpg', 4 from public.posts where content = 'riêng'$$);
select t.login('B');
select t.is('B không thấy ảnh của bài private', not exists (select 1 from storage.objects) and not exists (select 1 from public.post_media));
select t.denied('B xóa ảnh A', $$delete from storage.objects$$);
select t.denied('B gắn ảnh vào bài A', $$insert into public.post_media (post_id, storage_path, sort_order) select id, t.id('B') || '/x.jpg', 0 from public.posts where content = 'bài A!'$$);
select t.login('A');
update public.posts set visibility = 'public' where content = 'riêng';
select t.login('guest');
select t.is('bài thành công khai thì ảnh đọc được', (select count(*) from storage.objects) = 1);

-- Quản trị viên
select t.login('M');
select t.is('admin đọc báo cáo', (select count(*) from public.reports) = 1);
select t.allowed('admin ẩn bài', $$select public.moderate_content('post', id, true) from public.posts where content = 'bài A!'$$);
select t.allowed('admin ẩn tin', $$select public.moderate_content('listing', id, true) from public.listings where title = 'Điện thoại'$$);
select t.allowed('admin xử lý báo cáo', $$select public.review_report(id, 'resolved') from public.reports$$);
select t.is('ghi người xử lý', (select reviewed_by = t.id('M') and reviewed_at is not null from public.reports));
select t.login('guest');
select t.is('bài và tin bị ẩn biến khỏi dòng tin', not exists (select 1 from public.feed_items where content = 'bài A!' or post_type = 'listing') and not exists (select 1 from public.listings));
select t.login('A');
select t.is('chủ vẫn thấy bài bị ẩn', exists (select 1 from public.posts where content = 'bài A!' and status = 'hidden'));
select t.denied('chủ không tự bỏ ẩn', $$update public.posts set status = 'published' where content = 'bài A!'$$);
select t.allowed('A xóa bài', $$delete from public.posts where content = 'bài A!'$$);
select t.login('M');
select t.is('báo cáo còn lại sau khi bài bị xóa', (select count(*) from public.reports) = 1);

reset role;
\pset format unaligned
\pset tuples_only on
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
