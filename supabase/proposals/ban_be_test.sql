-- Kiểm thử ban_be.sql: quan hệ bạn bè 2 chiều, đồng bộ chat_pairs, từ chối im lặng, chờ 7 ngày, mã QR kết bạn hồ sơ riêng tư,
-- bài viết và Quanh đây phạm vi bạn bè, chặn cắt sạch kết bạn, bạn chung chỉ trả số lượng, giới hạn tần suất và cột hồ sơ mới.
-- BA, BB, BC, BD: thành viên (BB để riêng tư).
reset role; truncate t.log;
select to_regprocedure('public.friend_send(uuid,text,text)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có tính năng bạn bè';
  \quit
\endif

insert into auth.users (id) select t.id(k) from unnest(array['BA','BB','BC','BD','BE']) k on conflict do nothing;
update public.profiles set is_public = true, display_name = 'Bạn A' where id = t.id('BA');
update public.profiles set is_public = false, display_name = 'Bạn B' where id = t.id('BB');
update public.profiles set is_public = true, display_name = 'Bạn C' where id = t.id('BC');
update public.profiles set is_public = true, display_name = 'Bạn D' where id = t.id('BD');
update public.profiles set is_public = true, display_name = 'Bạn E' where id = t.id('BE');

-- Khách (anon)
select t.login('guest');
select t.is('khách không gọi được hàm bạn bè',
  t.code('select public.friend_list()') = '42501'
  and t.code(format('select public.friend_send(%L)', t.id('BA'))) = '42501'
  and t.code(format('select public.friend_status(%L)', t.id('BA'))) = '42501'
  and t.code('select public.friend_code_get(false)') = '42501'
  and t.code($$select public.friend_code_lookup('MCVN2727AB')$$) = '42501');
select t.is('khách không đọc được hồ sơ riêng tư',
  (select count(*) = 0 from public.profiles where id = t.id('BB')));

-- Thành viên không đọc thẳng bảng riêng tư
select t.login('BA');
select t.is('thành viên không đọc thẳng friendships/friend_codes',
  t.code('select * from private.friendships') = '42501'
  and t.code('select * from private.friend_codes') = '42501');
select t.is('không kết bạn với chính mình hoặc mèo Phóng viên',
  t.code(format('select public.friend_send(%L)', t.id('BA'))) = '22023'
  and t.code($$select public.friend_send('00000000-0000-4000-8000-0000000000c1')$$) = '22023');

-- Cập nhật hồ sơ mới & kiểm ràng buộc
select t.is('cập nhật được ảnh bìa preset và mục giới thiệu',
  t.code($$update public.profiles set cover_url = 'preset:dd-hop-sai-van', home_area = 'taipa', hometown = 'Nghệ An', job_field = 'Khách sạn', languages = array['vi','yue'] where id = auth.uid()$$) = 'ok');
select t.is('ràng buộc ảnh bìa lạ, khu vực lạ, ngôn ngữ lạ bị từ chối',
  t.code($$update public.profiles set cover_url = 'https://evil.example/a.jpg' where id = auth.uid()$$) = '23514'
  and t.code($$update public.profiles set home_area = 'mars' where id = auth.uid()$$) = '23514'
  and t.code($$update public.profiles set languages = array['xx'] where id = auth.uid()$$) = '23514');

-- Hồ sơ riêng tư không gửi được nếu thiếu mã QR
select t.is('không gửi kết bạn tới hồ sơ riêng tư khi thiếu mã',
  t.code(format('select public.friend_send(%L)', t.id('BB'))) = 'P0002');
select t.is('người chưa kết bạn không mở chat thẳng được với hồ sơ riêng tư',
  t.code(format('select public.start_direct_conversation(%L)', t.id('BB'))) = 'P0002');

-- Lấy mã QR của BB rồi kết bạn qua mã
select t.login('BB');
select public.friend_code_get(false) as ma_bb \gset
select t.is('mã kết bạn đủ 10 ký tự hợp lệ', :'ma_bb' ~ '^[A-Z2-9]{10}$');
select public.friend_code_get(true) as ma_bb_moi \gset
select t.is('đổi mã tạo mã mới khác mã cũ', :'ma_bb_moi' <> :'ma_bb' and :'ma_bb_moi' ~ '^[A-Z2-9]{10}$');

select t.login('BA');
select t.is('mã cũ đã vô hiệu', public.friend_code_lookup(:'ma_bb') is null);
select t.is('mã mới tra ra đúng chủ nhân', (public.friend_code_lookup(:'ma_bb_moi') ->> 'id')::uuid = t.id('BB'));
select t.is('gửi kết bạn tới BB qua mã thành công', public.friend_send(t.id('BB'), 'Chào bạn cùng khu', :'ma_bb_moi') = 'pending');
select t.is('trạng thái BA nhìn BB là outgoing', (public.friend_status(t.id('BB')) ->> 'state') = 'outgoing');

-- BB đồng ý: mở khóa chat_pairs, đọc hồ sơ riêng tư, đọc bài chỉ bạn bè, mở chat thẳng được
select t.login('BB');
select t.is('BB thấy lời mời kèm lời chào',
  jsonb_array_length(public.friend_list() -> 'incoming') = 1
  and public.friend_list() -> 'incoming' -> 0 ->> 'note' = 'Chào bạn cùng khu');
select public.friend_respond(t.id('BA'), true);
select t.is('đã đồng ý thành bạn bè', (public.friend_status(t.id('BA')) ->> 'state') = 'friends');
reset role;
select t.is('chat_pairs được đồng bộ sang accepted',
  exists (select 1 from private.chat_pairs where low = least(t.id('BA'), t.id('BB')) and high = greatest(t.id('BA'), t.id('BB')) and status = 'accepted'));

-- Đăng bài 'friends' và chia sẻ Quanh đây 'friends'
select t.login('BB');
insert into public.posts (id, author_id, topic, content, visibility) values (t.id('P_FR'), t.id('BB'), 'share', 'Bài chỉ bạn bè xem', 'friends');
select public.near_put(jsonb_build_object('mood', 'cafe', 'body', 'Uống cà phê cùng bạn', 'lat', 22.1973, 'lng', 113.5425, 'friends', true, 'hours', 1, 'adult', true)) as near_fr \gset

select t.login('BA');
select t.is('bạn bè đọc được hồ sơ riêng tư của BB', (select count(*) = 1 from public.profiles where id = t.id('BB')));
select t.is('bạn bè đọc được bài chỉ bạn bè của BB', (select count(*) = 1 from public.posts where id = t.id('P_FR')));
select t.is('bạn bè mở chat thẳng được với BB dù riêng tư', t.code(format('select public.start_direct_conversation(%L)', t.id('BB'))) = 'ok');
select t.is('bạn bè thấy Quanh đây chỉ bạn bè của BB',
  exists (select 1 from jsonb_array_elements(public.near_list() -> 'items') x where (x ->> 'id')::uuid = :'near_fr'::uuid and (x ->> 'is_friends')::boolean and (x ->> 'is_friend')::boolean));

select t.login('BC');
select t.is('người lạ không đọc được hồ sơ, bài friends, hay Quanh đây friends của BB',
  (select count(*) = 0 from public.profiles where id = t.id('BB'))
  and (select count(*) = 0 from public.posts where id = t.id('P_FR'))
  and not exists (select 1 from jsonb_array_elements(public.near_list() -> 'items') x where (x ->> 'id')::uuid = :'near_fr'::uuid));

-- Gửi chéo tự động chấp nhận & tính bạn chung
select t.login('BC');
select public.friend_send(t.id('BA'), 'Gửi trước');
select t.login('BA');
select t.is('hai bên gửi chéo tự động thành bạn bè', public.friend_send(t.id('BC'), 'Gửi lại') = 'accepted');
-- BC cũng kết bạn với BD, BA kiểm tra bạn chung với BD = 1 (là BC)
select t.login('BC');
select public.friend_send(t.id('BD'), '');
select t.login('BD');
select public.friend_respond(t.id('BC'), true);
select t.login('BA');
select t.is('đếm đúng 1 bạn chung mà không lộ danh sách',
  (public.friend_status(t.id('BD')) ->> 'mutual_count')::int = 1
  and not (public.friend_status(t.id('BD')) ? 'mutual_ids')
  and ((public.friend_mutuals(array[t.id('BD'), t.id('BC')]) -> t.id('BD')::text ->> 'mutual_count')::int) = 1
  and ((public.friend_mutuals(array[t.id('BD'), t.id('BC')]) -> t.id('BC')::text ->> 'is_friend')::boolean));

-- Từ chối im lặng & chờ 7 ngày
select t.login('BA');
select public.friend_send(t.id('BE'), '');
select t.login('BE');
select public.friend_respond(t.id('BA'), false);
select t.is('từ chối im lặng không sinh thông báo friend_accepted',
  (select count(*) = 0 from public.notifications where recipient_id = t.id('BA') and actor_id = t.id('BE')));
select t.login('BA');
select t.is('bị từ chối phải chờ 7 ngày mới gửi lại được',
  t.code(format('select public.friend_send(%L)', t.id('BE'))) = 'CB031');

-- Chặn xóa sạch kết bạn
select t.login('BA');
insert into public.user_blocks (blocker_id, blocked_id) values (t.id('BA'), t.id('BC'));
select t.is('chặn là mất kết bạn ngay', (public.friend_status(t.id('BC')) ->> 'state') = 'none');
select t.is('đã chặn không gửi kết bạn được', t.code(format('select public.friend_send(%L)', t.id('BC'))) = 'CB001');

-- Báo cáo kết quả
select count(*) || ' đạt' from t.log where ok;
select 'LỖI: ' || name from t.log where not ok;
