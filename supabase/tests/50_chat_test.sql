-- Chat: X người mua, Y người bán, Z người ngoài, W quản trị viên.
reset role; truncate t.log;
insert into auth.users (id) select t.id(k) from unnest(array['X','Y','Z','W']) k;
insert into public.user_roles values (t.id('W'), 'admin');
insert into public.listings (id, owner_id, category_id, title, price, status) values (t.id('tin-y'), t.id('Y'), 'cong-nghe', 'Máy ảnh', 900, 'published'), (t.id('nhap-y'), t.id('Y'), 'cong-nghe', 'Tin nháp', 1, 'draft'), (t.id('tin-z'), t.id('Z'), 'cong-nghe', 'Loa kéo', 5, 'published');
create table t.v (k text primary key, id uuid); grant all on t.v to anon, authenticated;
create function t.v(p text) returns uuid language sql stable security definer as $$ select id from t.v where k = p $$; grant execute on function t.v(text) to anon, authenticated;
-- Trả về mã lỗi, hoặc 'ok'.
create function t.code(p_sql text) returns text language plpgsql as $$ begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$; grant execute on function t.code(text) to anon, authenticated;

select t.login('guest');
do $$ declare q text; begin foreach q in array array['select * from public.conversations', 'select * from public.messages', 'select * from public.user_blocks', 'select public.start_conversation(t.id(''tin-y''))', 'select public.send_message(t.id(''x''), ''hi'', t.id(''c''))',
  'select * from public.my_conversations()', 'select public.unread_messages()', 'select public.mark_conversation_read(t.id(''x''))', 'select * from public.admin_report_chat(t.id(''x''))',
  'insert into public.listings (owner_id, category_id, title, status) values (t.id(''X''), ''cong-nghe'', ''x'', ''published'')', 'insert into public.favorites values (t.id(''X''), t.id(''tin-y''))', 'insert into public.post_likes (post_id, user_id) values (t.id(''x''), t.id(''X''))',
  'insert into public.post_comments (post_id, author_id, content) values (t.id(''x''), t.id(''X''), ''x'')', 'insert into public.user_follows values (t.id(''X''), t.id(''Y''))', 'insert into public.stores (owner_id, name) values (t.id(''X''), ''x'')', 'delete from public.listings', 'update public.listings set title = ''x''',
  'truncate public.listings cascade', 'select * from public.favorites', 'select * from public.store_follows', 'select phone from public.profiles', 'select * from public.listing_contacts'] loop perform t.is('khách bị từ chối quyền: ' || q, t.code(q) = '42501'); end loop; end $$;
select t.is('khách vẫn đọc tin công khai', exists (select 1 from public.listings where id = t.id('tin-y')) and not exists (select 1 from public.listings where id = t.id('nhap-y')));
reset role;
select t.is('khách không còn quyền ghi bảng nào', not exists (select 1 from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT'));

select t.login('X');
insert into t.v values ('xy', public.start_conversation(t.id('tin-y')));
select t.is('bấm lại không tạo trùng', public.start_conversation(t.id('tin-y')) = t.v('xy') and (select count(*) from public.conversations) = 1);
select t.is('không chat với tin nháp', t.code($$select public.start_conversation(t.id('nhap-y'))$$) = 'P0002');
select t.login('Y');
select t.is('không chat với tin của mình', t.code($$select public.start_conversation(t.id('tin-y'))$$) = '22023');
select t.is('người bán chưa thấy cuộc trò chuyện trống', not exists (select 1 from public.conversations) and not exists (select 1 from public.my_conversations(t.v('xy'))));

select t.login('X');
select t.is('gửi', t.code($$select public.send_message(t.v('xy'), '  Còn hàng không ạ?  ', t.id('c1'))$$) = 'ok');
select t.is('gửi lại cùng mã không lặp', t.code($$select public.send_message(t.v('xy'), 'Còn hàng không ạ?', t.id('c1'))$$) = 'ok' and (select count(*) from public.messages) = 1);
select t.is('người gửi do máy chủ ghi, đã cắt khoảng trắng', (select sender_id = t.id('X') and body = 'Còn hàng không ạ?' from public.messages));
select t.is('tin trống', t.code($$select public.send_message(t.v('xy'), '   ', t.id('c2'))$$) = '23514');
select t.is('tin quá dài', t.code($$select public.send_message(t.v('xy'), repeat('x', 2001), t.id('c2'))$$) = '23514');
do $$ declare q text; begin foreach q in array array[
  $q$insert into public.messages (conversation_id, sender_id, body, client_id) values (t.v('xy'), t.id('Y'), 'giả mạo', t.id('g'))$q$, $q$insert into public.messages (conversation_id, sender_id, body, client_id) values (t.v('xy'), t.id('X'), 'né giới hạn', t.id('g'))$q$,
  $q$update public.messages set body = 'sửa'$q$, $q$update public.messages set sender_id = t.id('Y')$q$, 'delete from public.messages', $q$insert into public.conversations (buyer_id, seller_id) values (t.id('X'), t.id('Z'))$q$, $q$update public.conversations set seller_id = t.id('Z')$q$, 'delete from public.conversations',
  $q$insert into public.user_blocks (blocker_id, blocked_id) values (t.id('Y'), t.id('Z'))$q$, $q$select private.ping(t.id('Y'), 'message', t.v('xy'))$q$, $q$select private.is_blocked(t.id('Y'), t.id('Z'))$q$, 'select * from private.chat_access_log'] loop perform t.denied('X: ' || q, q); end loop; end $$;

select t.login('Y');
select t.is('hộp thư người bán', (select other_id = t.id('X') and unread = 1 and is_seller and not last_mine and last_body = 'Còn hàng không ạ?' and listing_id = t.id('tin-y') and listing_title = 'Máy ảnh' from public.my_conversations()));
select t.is('đếm chưa đọc', public.unread_messages() = 1);
select public.mark_conversation_read(t.v('xy'));
select t.is('xem yêu cầu chưa chấp nhận thì chưa tính là đã đọc', public.unread_messages() = 1);
select t.is('người bán trả lời', t.code($$select public.send_message(t.v('xy'), 'Còn bạn', t.id('c1'))$$) = 'ok');
select public.mark_conversation_read(t.v('xy'));
select t.is('trả lời là chấp nhận, đánh dấu đã đọc', public.unread_messages() = 0);
insert into t.v select 'tin-cua-y', id from public.messages where sender_id = t.id('Y');
select t.is('tự báo cáo tin của mình', t.code($$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('Y'), 'message', t.v('tin-cua-y'), 'spam')$$) = '23514');

do $$ declare k text; q text; begin foreach k in array array['Z', 'W'] loop perform t.login(k);
  perform t.is(k || ' không đọc được gì', not exists (select 1 from public.messages) and not exists (select 1 from public.conversations) and not exists (select 1 from public.my_conversations(t.v('xy'))) and public.unread_messages() = 0);
  perform t.is(k || ' không gửi được', t.code($q$select public.send_message(t.v('xy'), 'chen vào', t.id('c9'))$q$) = '42501');
  perform t.is(k || ' không đánh dấu đọc được', t.code($q$select public.mark_conversation_read(t.v('xy'))$q$) = '42501');
  perform t.is(k || ' không báo cáo chat người khác', t.code(format($q$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id(%L), 'conversation', t.v('xy'), 'spam')$q$, k)) = '23514');
end loop; end $$;

-- Kênh báo tức thì
reset role;
select t.is('kênh chỉ có mã, không có nội dung', (select count(*) from realtime.messages where topic = 'user:' || t.id('Y')::text) > 0 and not exists (select 1 from realtime.messages where payload::text like '%hàng%' or not private));
select t.login('Y'); select set_config('realtime.topic', 'user:' || t.id('Y')::text, false);
select t.is('nghe kênh của mình', exists (select 1 from realtime.messages));
select t.denied('tự phát lên kênh', $$insert into realtime.messages (topic, extension, payload, private) values ('user:' || t.id('Y')::text, 'broadcast', '{}', true)$$);
select t.login('Z');
select t.is('không nghe được kênh người khác', not exists (select 1 from realtime.messages));
select t.login('guest');
select t.is('khách không nghe được', not exists (select 1 from realtime.messages));

-- Chặn
select t.login('Y');
select t.allowed('Y chặn X', $$insert into public.user_blocks (blocked_id) values (t.id('X'))$$);
select t.is('Y thấy mình đã chặn', (select is_blocked from public.my_conversations()));
select t.is('Y cũng không gửi được khi đang chặn', t.code($$select public.send_message(t.v('xy'), 'a', t.id('c3'))$$) = 'CB001');
select t.login('X');
select t.is('X bị chặn gửi', t.code($$select public.send_message(t.v('xy'), 'a', t.id('c4'))$$) = 'CB001');
select t.is('X không biết ai chặn', not exists (select 1 from public.user_blocks) and not (select is_blocked from public.my_conversations()));
select t.denied('X tự gỡ chặn', $$delete from public.user_blocks$$);
select t.is('gửi lại tin đã lưu vẫn báo xong', t.code($$select public.send_message(t.v('xy'), 'Còn hàng không ạ?', t.id('c1'))$$) = 'ok');
select t.is('vẫn đọc được tin cũ', (select count(*) from public.messages) = 2);
select t.login('Y'); select t.allowed('Y bỏ chặn', $$delete from public.user_blocks where blocked_id = t.id('X')$$);

-- Giới hạn tần suất
select t.login('X');
do $$ declare n int := 0; begin for i in 1..30 loop if t.code(format($q$select public.send_message(t.v('xy'), 'spam %s', gen_random_uuid())$q$, i)) = 'ok' then n := n + 1; end if; end loop; perform t.is('một phút tối đa 20 tin', n = 19); end $$;
select t.is('mã lỗi quá nhanh', t.code($$select public.send_message(t.v('xy'), 'x', gen_random_uuid())$$) = 'PT429');
select t.login('guest'); reset role; insert into public.listings (id, owner_id, category_id, title, status) select t.id('sp' || i), t.id('Y'), 'cong-nghe', 'Sản phẩm', 'published' from generate_series(1, 35) i;
select t.login('X');
do $$ declare n int := 0; begin for i in 1..35 loop if t.code(format($q$select public.start_conversation(t.id('sp%s'))$q$, i)) = 'ok' then n := n + 1; end if; end loop; perform t.is('một ngày tối đa 30 cuộc mới', n = 29); end $$;

-- Báo cáo và quy trình của quản trị viên
select t.allowed('X báo cáo tin nhắn', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('X'), 'message', t.v('tin-cua-y'), 'abuse')$$);
select t.allowed('X báo cáo cuộc trò chuyện', $$insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('X'), 'conversation', t.v('xy'), 'spam')$$);
insert into t.v select 'bc', id from public.reports where target_type = 'conversation';
select t.denied('X mở chat như quản trị', $$select * from public.admin_report_chat(t.v('bc'))$$);
select t.login('W');
select t.is('quản trị thấy đúng tin bị báo cáo', (select content = 'Còn bạn' and owner_id = t.id('Y') from public.admin_reports() where target_type = 'message'));
select t.is('báo cáo cuộc trò chuyện chưa lộ nội dung', (select content = 'Máy ảnh' and owner_id = t.id('Y') from public.admin_reports() where target_type = 'conversation'));
select t.is('mở tối đa 20 tin', (select count(*) from public.admin_report_chat(t.v('bc'))) = 20);
select t.is('ngoài báo cáo thì vẫn không đọc được', not exists (select 1 from public.messages));
select public.review_report(t.v('bc'), 'resolved');
select t.denied('đóng báo cáo thì hết xem', $$select * from public.admin_report_chat(t.v('bc'))$$);
reset role;
select t.is('có nhật ký xem chat', (select count(*) from private.chat_access_log where admin_id = t.id('W')) = 1);
-- Tin bị ẩn hoặc xóa
update public.listings set is_hidden = true where id = t.id('tin-y');
select t.login('X'); select t.is('tin đã ẩn: còn tên, mất liên kết', (select listing_id is null and listing_title = 'Máy ảnh' from public.my_conversations(t.v('xy'))));
reset role; delete from public.listings where id = t.id('tin-y');
select t.login('X'); select t.is('xóa tin không mất chat', (select count(*) from public.messages) = 21 and (select listing_title from public.my_conversations(t.v('xy'))) = 'Máy ảnh');
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
