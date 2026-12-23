-- Yêu cầu trò chuyện: A nhắn B. C người ngoài. Thử chấp nhận, từ chối, chặn, lách giới hạn, video, tin thoại, vị trí.
reset role; truncate t.log; truncate private.chat_pairs;
insert into auth.users (id) select t.id('r' || k) from unnest(array['A','B','C','D','E','F','G','H']) k;
insert into public.user_roles values (t.id('rH'), 'admin');
insert into public.listings (id, owner_id, category_id, title, price, status) select t.id('rl' || i), t.id('rB'), 'cong-nghe', 'Món của B ' || i, 5, 'published' from generate_series(1, 4) i;
create table t.r (k text primary key, id uuid); grant all on t.r to anon, authenticated;
create function t.r(p text) returns uuid language sql stable security definer as $$ select id from t.r where k = p $$; grant execute on function t.r(text) to anon, authenticated;
create function t.nhan99d(c text, body text, k text, extra text default '') returns text language sql as $$ select t.code(format('select public.send_message(p_conversation => t.r(%L), p_body => %L, p_client_id => t.id(%L) %s)', c, body, k, extra)) $$; grant execute on function t.nhan99d(text, text, text, text) to anon, authenticated;
create function t.trang(c text) returns text language sql as $$ select state || coalesce(' ' || left_count, '') from public.my_conversations(t.r(c)) $$; grant execute on function t.trang(text) to anon, authenticated;
create function t.tra99d(c text, y boolean) returns text language sql as $$ select t.code(format('select public.respond_chat_request(t.r(%L), %L)', c, y)) $$; grant execute on function t.tra99d(text, boolean) to anon, authenticated;

select t.login('guest');
select t.is('khách không trả lời được yêu cầu', t.tra99d('ab', true) = '42501');
select t.denied('khách không đọc bảng trạng thái', 'select * from private.chat_pairs');

-- 1, 2, 3: hai tin mở đầu, tin thứ ba bị khóa ở máy chủ
select t.login('rA'); insert into t.r values ('ab', public.start_conversation(t.id('rl1')));
select t.is('chưa nhắn: còn 2', t.trang('ab') = 'new 2');
select t.is('tin mở đầu không được kèm vị trí', t.nhan99d('ab', '', 'a0', $$, p_place => '{"name":"Taipa"}'$$) = 'CB004');
select t.is('bị từ chối thì không mất lượt', t.trang('ab') = 'new 2');
select t.is('tin 1', t.nhan99d('ab', 'Chào B', 'a1') = 'ok' and t.trang('ab') = 'waiting 1');
select t.is('gửi lại đúng tin đó không mất thêm lượt', t.nhan99d('ab', 'Chào B', 'a1') = 'ok' and t.trang('ab') = 'waiting 1' and (select count(*) from public.messages) = 1);
select t.is('tin 2', t.nhan99d('ab', 'Còn không', 'a2') = 'ok' and t.trang('ab') = 'waiting 0');
select t.is('tin 3 bị chặn', t.nhan99d('ab', 'Alo', 'a3') = 'CB003' and (select count(*) from public.messages) = 2);
insert into t.r values ('ab2', public.start_conversation(t.id('rl2'))), ('abd', public.start_direct_conversation(t.id('rB')));
select t.is('mở cuộc khác với cùng người không có thêm lượt', t.r('ab2') <> t.r('ab') and t.nhan99d('ab2', 'lách', 'a4') = 'CB003' and t.nhan99d('abd', 'lách', 'a5') = 'CB003' and t.trang('ab2') = 'waiting 0');
select t.is('người gửi không tự chấp nhận được', t.tra99d('ab', true) = '42501');
do $$ declare q text; begin foreach q in array array['select * from private.chat_pairs', $q$update private.chat_pairs set status = 'accepted'$q$, $q$insert into private.chat_pairs values (t.id('rA'), t.id('rB'), t.id('rB'), 'accepted')$q$, 'delete from private.chat_pairs',
  $q$insert into public.messages (conversation_id, sender_id, body, client_id) values (t.r('ab'), t.id('rA'), 'x', t.id('z'))$q$, $q$select private.is_declined(t.id('rA'), t.id('rB'))$q$] loop perform t.denied('A: ' || q, q); end loop; end $$;
select t.login('rC');
select t.is('người ngoài không đọc, không trả lời, không gửi được', t.trang('ab') is null and not exists (select 1 from public.messages) and t.tra99d('ab', true) = '42501' and t.nhan99d('ab', 'chen', 'c1') = '42501');

-- B xem mà chưa trả lời
select t.login('rB');
select t.is('B thấy yêu cầu', t.trang('ab') = 'request' and (select count(*) from public.my_conversations() where state = 'request') = 1 and public.unread_messages() = 2);
select public.mark_conversation_read(t.r('ab')); select t.is('xem yêu cầu không báo Đã xem', not exists (select 1 from public.messages where read_at is not null));
-- 4: chấp nhận
select t.is('B chấp nhận', t.tra99d('ab', true) = 'ok' and t.trang('ab') = 'open'); select t.is('chấp nhận lần nữa không sao, từ chối sau khi nhận thì không được', t.tra99d('ab', true) = 'ok' and t.tra99d('ab', false) = '22023');
select t.is('B trả lời', t.nhan99d('ab', 'Còn', 'b1') = 'ok'); select public.mark_conversation_read(t.r('ab'));
select t.login('rA');
select t.is('A gửi tiếp được, ở mọi cuộc với B', t.nhan99d('ab', 'Tốt quá', 'a6') = 'ok' and t.nhan99d('ab2', 'Món kia nữa', 'a7') = 'ok' and t.trang('ab2') = 'open');
select t.is('A thấy đã xem sau khi chấp nhận', exists (select 1 from public.messages where read_at is not null and sender_id = t.id('rA')));

-- Video, tin thoại, vị trí sau khi chấp nhận
insert into storage.objects (bucket_id, name) values ('chat-media', t.id('rA') || '/v1.webm'), ('chat-media', t.id('rA') || '/t1.m4a'), ('chat-media', t.id('rA') || '/bo.webm');
select t.is('không tải vào thư mục người khác', t.code($$insert into storage.objects (bucket_id, name) values ('chat-media', t.id('rB') || '/x.webm')$$) = '42501');
select t.is('gửi video', t.nhan99d('ab', '', 'v1', format(', p_media => %L, p_kind => ''video'', p_seconds => 12', t.id('rA') || '/v1.webm')) = 'ok');
select t.is('gửi tin thoại', t.nhan99d('ab', '', 'v2', format(', p_media => %L, p_kind => ''voice'', p_seconds => 7', t.id('rA') || '/t1.m4a')) = 'ok');
select t.is('tệp chưa có trong kho', t.nhan99d('ab', '', 'v3', format(', p_media => %L, p_kind => ''video'', p_seconds => 1', t.id('rA') || '/khong.webm')) = '22023');
select t.is('video quá dài', t.nhan99d('ab', '', 'v4', format(', p_media => %L, p_kind => ''video'', p_seconds => 90', t.id('rA') || '/bo.webm')) = '23514');
select t.is('loại lạ, thiếu loại, thiếu thời lượng', t.nhan99d('ab', '', 'v5', format(', p_media => %L, p_kind => ''exe'', p_seconds => 9', t.id('rA') || '/bo.webm')) = '23514' and t.nhan99d('ab', '', 'v5', format(', p_media => %L', t.id('rA') || '/bo.webm')) = '23514' and t.nhan99d('ab', '', 'v5', format(', p_media => %L, p_kind => ''video''', t.id('rA') || '/bo.webm')) = '23514');
select t.is('hai tệp trong một tin', t.nhan99d('ab', '', 'v6', format(', p_media => %L, p_kind => ''video'', p_seconds => 1, p_place => ''{"name":"x"}''', t.id('rA') || '/bo.webm')) = '23514');
select t.is('gửi vị trí có tọa độ, và vị trí nhập tay', t.nhan99d('ab', '', 'p1', $$, p_place => '{"name":"Senado","lat":22.1937,"lng":113.5399}'$$) = 'ok' and t.nhan99d('ab', 'Hẹn ở đây', 'p2', $$, p_place => '{"name":"Quán A","address":"Rua X"}'$$) = 'ok');
do $$ declare p text; begin foreach p in array array['{}', '[]', '"x"', 'null', '{"name":""}', '{"name":5}', '{"name":"x","lat":1}', '{"name":"x","lat":"1","lng":"2"}', '{"name":"x","lat":91,"lng":0}', '{"name":"x","url":"javascript:1"}', '{"name":"x","address":{"a":1}}'] loop
  perform t.is('vị trí sai: ' || p, t.nhan99d('ab', 'chữ', 'px', format(', p_place => %L', p)) = '23514'); end loop; end $$;
delete from storage.objects where name in (t.id('rA') || '/v1.webm', t.id('rA') || '/bo.webm');
select t.is('tệp đã gửi không xóa được, chưa gửi thì bỏ được', (select array_agg(name order by name) = array[t.id('rA') || '/t1.m4a', t.id('rA') || '/v1.webm'] from storage.objects where bucket_id = 'chat-media'));
select t.login('rB'); select t.is('người nhận mở được tệp', (select count(*) from storage.objects where bucket_id = 'chat-media') = 2);
select t.is('hộp thư ghi loại tin cuối', (select last_kind from public.my_conversations(t.r('ab'))) = 'place');
select t.login('rC'); select t.is('người ngoài không mở được tệp', not exists (select 1 from storage.objects where bucket_id = 'chat-media'));

-- 5: từ chối. D nhắn B.
select t.login('rD'); insert into t.r values ('db', public.start_direct_conversation(t.id('rB'))); select t.nhan99d('db', 'Hi', 'd1');
select t.login('rB'); select t.is('B từ chối', t.tra99d('db', false) = 'ok' and t.trang('db') = 'declined'); select t.is('không còn trong hộp thư, không còn tính chưa đọc', not exists (select 1 from public.my_conversations() where id = t.r('db')) and public.unread_messages() = (select count(*) from public.messages where sender_id = t.id('rA') and read_at is null));
select t.login('rD'); select t.is('D không gửi tiếp được, cùng câu trả lời như bị chặn', t.nhan99d('db', 'Sao vậy', 'd2') = 'CB001' and t.trang('db') = 'closed');
select t.is('D không mở được cuộc mới qua tin đăng', t.code($$select public.start_conversation(t.id('rl3'))$$) = 'CB001'); select t.is('D vẫn đọc được tin mình đã gửi', (select count(*) from public.messages) = 1);
select t.login('rB'); select t.is('B đổi ý vẫn chấp nhận được', t.tra99d('db', true) = 'ok'); select t.login('rD'); select t.is('D gửi được lại', t.nhan99d('db', 'Cảm ơn', 'd3') = 'ok');

-- 6: chặn. E nhắn B rồi bị chặn.
select t.login('rE'); insert into t.r values ('eb', public.start_direct_conversation(t.id('rB'))); select t.nhan99d('eb', 'Hi', 'e1');
select t.login('rB'); insert into public.user_blocks (blocked_id) values (t.id('rE'));
select t.is('chặn rồi thì yêu cầu biến mất, không chấp nhận được', not exists (select 1 from public.my_conversations() where id = t.r('eb')) and t.tra99d('eb', true) = 'CB001');
select t.login('rE'); select t.is('E không gửi, không mở cuộc mới được', t.nhan99d('eb', 'x', 'e2') = 'CB001' and t.code($$select public.start_conversation(t.id('rl4'))$$) = 'CB001' and t.trang('eb') = 'closed');
insert into public.user_blocks (blocked_id) values (t.id('rB')); select t.is('hai bên chặn nhau', t.nhan99d('eb', 'x', 'e3') = 'CB001');
select t.login('rB'); delete from public.user_blocks where blocked_id = t.id('rE'); select t.is('một bên bỏ chặn thì vẫn chưa nhắn được', t.nhan99d('eb', 'x', 'b9') = 'CB001');

-- 7: hai người nhắn nhau: người trả lời thành chấp nhận
select t.login('rF'); insert into t.r values ('fg', public.start_direct_conversation(t.id('rG'))); select t.nhan99d('fg', 'Hi', 'f1');
select t.login('rG'); select t.is('G nhắn lại là chấp nhận', public.start_direct_conversation(t.id('rF')) = t.r('fg') and t.nhan99d('fg', 'Hi', 'g1') = 'ok' and t.trang('fg') = 'open');
reset role; select t.is('mỗi cặp một dòng', (select count(*) = count(distinct (low, high)) from private.chat_pairs));

-- Báo cáo, quản trị, thông báo đẩy
select t.login('rB'); insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('rB'), 'conversation', t.r('ab'), 'spam');
reset role; insert into t.r select 'bc', id from public.reports where target_id = t.r('ab');
select t.login('rH'); select t.is('quản trị chưa mở thì chưa xem được tệp', not exists (select 1 from storage.objects where bucket_id = 'chat-media'));
select t.is('quản trị thấy đủ loại nội dung', (select count(*) filter (where media_kind = 'video') = 1 and count(*) filter (where media_kind = 'voice') = 1 and count(*) filter (where place is not null) = 2 from public.admin_report_chat(t.r('bc'))));
select t.is('mở rồi thì xem được tệp', (select count(*) from storage.objects where bucket_id = 'chat-media') = 2);
select t.login('rC'); insert into t.r values ('cb', public.start_direct_conversation(t.id('rB'))); select t.nhan99d('cb', 'nội dung lạ', 'cb1');
reset role; select t.is('đẩy: ghi rõ là yêu cầu', (select (public.push_job((select value from private.app_secret where name = 'push_key'), 'message', m.id) ->> 'request')::boolean from public.messages m where m.client_id = t.id('cb1')));
select t.is('đẩy: tin bình thường ghi loại', (select public.push_job((select value from private.app_secret where name = 'push_key'), 'message', m.id) @> '{"request": false, "kind": "video"}' from public.messages m where m.client_id = t.id('v1')));

-- Xóa tài khoản: trạng thái và cuộc trò chuyện mất theo, người còn lại không lỗi
delete from auth.users where id = t.id('rF'); select t.is('xóa tài khoản dọn sạch', not exists (select 1 from private.chat_pairs where t.id('rF') in (low, high)));
select t.login('rG'); select t.is('người còn lại mở hộp thư bình thường', not exists (select 1 from public.my_conversations()) and t.nhan99d('fg', 'x', 'g9') = '42501');
-- Hạn mức tệp
reset role; insert into storage.objects (bucket_id, name, metadata) values ('chat-media', t.id('rG') || '/to.webm', '{"size": 209715200}');
select t.login('rG'); select t.is('quá 200 MB thì không tải thêm', t.code($$insert into storage.objects (bucket_id, name) values ('chat-media', t.id('rG') || '/nua.webm')$$) = '42501');
reset role;
-- Nhắn thẳng: hai người cùng mở trước khi ai gửi. Người mở trước vẫn gửi được tin đầu tiên.
insert into auth.users (id) values (t.id('rI')), (t.id('rJ'));
select t.login('rI'); insert into t.r values ('ij', public.start_direct_conversation(t.id('rJ')));
select t.login('rJ'); select t.is('cùng mở: chung một cuộc', public.start_direct_conversation(t.id('rI')) = t.r('ij'));
select t.login('rI'); select t.is('cùng mở: người mở trước vẫn gửi được', t.trang('ij') = 'new 2' and t.nhan99d('ij', 'Chào', 'ij1') = 'ok' and t.trang('ij') = 'waiting 1');
select t.login('rC'); select t.is('cùng mở: người ngoài vẫn không gửi được', t.nhan99d('ij', 'x', 'ij2') = '42501');
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
