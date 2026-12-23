-- Kiểm thử quyền của gọi thoại. A và B đã chấp nhận nhau; C người lạ; D và A mới là yêu cầu trò chuyện.
reset role; truncate t.log; truncate private.chat_pairs; delete from private.throttle;
insert into auth.users (id) select t.id('k' || k) from unnest(array['A','B','C','D']) k;
insert into public.conversations (id, buyer_id, seller_id, last_message_at) values (t.id('kab'), t.id('kA'), t.id('kB'), now()), (t.id('kad'), t.id('kA'), t.id('kD'), now()), (t.id('kcb'), t.id('kC'), t.id('kB'), now());
insert into private.chat_pairs (low, high, requester_id, status) values
  (least(t.id('kA'), t.id('kB')), greatest(t.id('kA'), t.id('kB')), t.id('kA'), 'accepted'), (least(t.id('kA'), t.id('kD')), greatest(t.id('kA'), t.id('kD')), t.id('kA'), 'pending'), (least(t.id('kC'), t.id('kB')), greatest(t.id('kC'), t.id('kB')), t.id('kC'), 'accepted');
create function t.goi(k text, c text, o text default 'v=0 moi') returns text language plpgsql as $$ begin return public.start_call(t.id(k), t.id(c), o); exception when others then return sqlstate; end $$;
create function t.dong(k text) returns text language sql security definer as $$ select media_seconds || case when read_at is null then ' chưa đọc' else ' đã đọc' end || case when sender_id = t.id('kA') then ' A' else ' khác' end from public.messages where call_id = t.id(k) $$;
create function t.kq(k text) returns text language sql security definer as $$ select status || coalesce(' ' || offer, '') || coalesce(' ' || answer, '') from private.calls where id = t.id(k) $$;
create function t.lui(k text, s int) returns void language sql security definer as $$ update private.calls set created_at = created_at - make_interval(secs => s), answered_at = answered_at - make_interval(secs => s), seen_at = seen_at - make_interval(secs => s) where id = t.id(k) $$;
grant execute on function t.goi(text, text, text), t.dong(text), t.kq(text), t.lui(text, int) to anon, authenticated;

select t.login('guest');
do $$ declare q text; begin foreach q in array array[$q$select public.start_call(t.id('x'), t.id('kab'), 'v=0')$q$, 'select * from public.incoming_call()', $q$select * from public.call_state(t.id('x'))$q$, $q$select public.answer_call(t.id('x'), 'v=0')$q$, $q$select public.end_call(t.id('x'))$q$, 'select public.accepts_calls()', 'select public.set_accepts_calls(false)', 'select * from private.calls'] loop perform t.denied('khách: ' || q, q); end loop; end $$;

select t.login('kA');
do $$ declare q text; begin foreach q in array array['select * from private.calls', 'select * from private.call_off', 'delete from private.calls', $q$select private.close_call(t.id('x'), true)$q$, 'select private.sweep_calls()', $q$select private.ping_call(t.id('kB'), t.id('x'), t.id('kab'))$q$] loop perform t.denied('thành viên: ' || q, q); end loop; end $$;
select t.is('chưa được chấp nhận thì không gọi được', t.goi('g0', 'kad') = 'CB001');
select t.is('không gọi vào cuộc trò chuyện của người khác', t.goi('g0', 'kcb') = '42501');
select t.is('lời mời sai hoặc quá dài bị từ chối', t.goi('g0', 'kab', '<script>') = '23514' and t.goi('g0', 'kab', 'v=0' || repeat('x', 20000)) = '23514');
select t.is('không tự tạo được dòng cuộc gọi', t.code($$select public.send_message(p_conversation => t.id('kab'), p_body => '', p_client_id => t.id('gia'), p_kind => 'call', p_seconds => 99)$$) = '23514');
select t.is('A gọi B', t.goi('g1', 'kab') = 'ringing');
select t.is('gửi lại cùng mã không tạo cuộc mới', t.goi('g1', 'kab') = 'ringing');
select t.is('đang gọi thì không gọi thêm', t.goi('g2', 'kab') = 'CB007');
select t.is('người gọi không tự nghe được', t.code($$select public.answer_call(t.id('g1'), 'v=0 x')$$) = '42501');
select t.login('kC');
select t.is('người ngoài không thấy, không nghe, không dập được', not exists (select 1 from public.call_state(t.id('g1'))) and not exists (select 1 from public.incoming_call())
  and t.code($$select public.answer_call(t.id('g1'), 'v=0 x')$$) = '42501' and t.code($$select public.end_call(t.id('g1'))$$) = '42501');
select t.is('người ngoài không chiếm được mã cuộc gọi', t.goi('g1', 'kcb') = '42501');
select t.is('B đang bận: báo bận và ghi gọi nhỡ', t.goi('c1', 'kcb') = 'busy' and t.dong('c1') = '0 chưa đọc khác');
select t.login('kB');
select t.is('B gọi lại đúng lúc A đang gọi: không tạo cuộc thứ hai', t.goi('g3', 'kab') = 'CB007');
select t.is('B thấy cuộc gọi đến kèm lời mời', (select offer from public.incoming_call()) = 'v=0 moi');
select t.is('B nghe', public.answer_call(t.id('g1'), 'v=0 dap'));
select t.is('máy khác của B nghe sau thì không được', not public.answer_call(t.id('g1'), 'v=0 may khac') and not exists (select 1 from public.incoming_call()));
select t.is('người nghe không cần thấy lời đáp', (select status || coalesce(answer, '') from public.call_state(t.id('g1'))) = 'active');
select t.login('kA');
select t.is('A nhận lời đáp', (select answer from public.call_state(t.id('g1'))) = 'v=0 dap');
select t.lui('g1', 65);
select t.is('gác máy: ghi thời lượng, không tính là chưa đọc', t.code($$select public.end_call(t.id('g1'))$$) = 'ok' and t.dong('g1') in ('65 đã đọc A', '66 đã đọc A'));
select t.is('kết thúc thì xóa địa chỉ mạng', t.kq('g1') = 'ended');
select t.is('gác máy lần nữa không ghi thêm', t.code($$select public.end_call(t.id('g1'))$$) = 'ok' and (select count(*) from public.messages where call_id = t.id('g1')) = 1);
select t.is('hộp thư hiện cuộc gọi', (select last_kind from public.my_conversations(t.id('kab'))) = 'call');

select t.is('gọi rồi hủy: gọi nhỡ', t.goi('g4', 'kab') = 'ringing' and t.code($$select public.end_call(t.id('g4'))$$) = 'ok' and t.dong('g4') = '0 chưa đọc A');
select t.login('kB'); select t.is('B nghe cuộc đã hủy: không được', not public.answer_call(t.id('g4'), 'v=0 tre')); select t.is('B có tin chưa đọc', public.unread_messages() >= 1);
select t.login('kA'); select t.goi('g5', 'kab');
select t.login('kB'); select t.is('B từ chối: không tính là chưa đọc', t.code($$select public.end_call(t.id('g5'))$$) = 'ok' and t.dong('g5') = '0 đã đọc A');
select t.login('kA'); select t.goi('g6', 'kab'); select t.lui('g6', 55);
select t.login('kB'); select t.is('reo quá lâu thì tự thành gọi nhỡ', not exists (select 1 from public.incoming_call()) and t.dong('g6') = '0 chưa đọc A');
select t.login('kA'); select t.goi('g7', 'kab'); select t.login('kB'); select public.answer_call(t.id('g7'), 'v=0 dap'); select t.lui('g7', 100);
select t.is('hai máy cùng mất: tự đóng, không bận mãi', (select status from public.call_state(t.id('g7'))) = 'ended' and t.dong('g7') like '% đã đọc A');

select t.login('kA'); select t.goi('g7b', 'kab'); select t.lui('g7b', 15); select public.call_state(t.id('g7b')); select t.lui('g7b', 10);
select t.login('kB'); select t.is('máy gọi còn báo thì vẫn reo', exists (select 1 from public.incoming_call())); select public.call_state(t.id('g7b')); select t.lui('g7b', 12);
select t.is('máy gọi tắt ngang thì thôi reo, người nhận hỏi không giữ được', not exists (select 1 from public.incoming_call()) and t.dong('g7b') = '0 chưa đọc A');
reset role; delete from private.calls where id = t.id('g7b'); select t.login('kB');
select public.set_accepts_calls(false); select t.is('B tắt nhận cuộc gọi', not public.accepts_calls());
select t.login('kA'); select t.is('A không gọi được', t.goi('g8', 'kab') = 'CB006' and public.accepts_calls());
select t.login('kB'); select public.set_accepts_calls(true);
select t.login('kA'); select t.goi('g8', 'kab');
select t.login('kB'); insert into public.user_blocks (blocked_id) values (t.id('kA'));
select t.is('chặn thì cuộc đang gọi dừng ngay', t.kq('g8') = 'ended' and not exists (select 1 from public.incoming_call()));
select t.login('kA'); select t.is('bị chặn thì không gọi được', t.goi('g9', 'kab') = 'CB001');
select t.login('kB'); delete from public.user_blocks;
select t.login('kA'); select t.goi('h1', 'kab'); select public.end_call(t.id('h1'));
select t.is('5 lần không ai nghe trong 10 phút thì phải nghỉ', t.goi('h2', 'kab') = 'PT429');

reset role;
update private.calls set created_at = created_at - interval '1 hour'; delete from private.throttle;
insert into private.push_devices (endpoint, user_id, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/goi', t.id('kB'), repeat('A', 87), repeat('B', 22)) on conflict do nothing;
select t.login('kA'); select t.goi('h3', 'kab'); reset role;
select t.is('thông báo đẩy khi đang reo', (select j->>'type' = 'call' and j->>'ref' = t.id('kab')::text and jsonb_array_length(j->'devices') = 1 from public.push_job((select value from private.app_secret where name = 'push_key'), 'call', t.id('h3')) j));
select private.close_call(t.id('h3'), false);
select t.is('hết reo thì không báo cuộc gọi, chỉ báo gọi nhỡ', (select jsonb_array_length(j->'devices') = 0 from public.push_job((select value from private.app_secret where name = 'push_key'), 'call', t.id('h3')) j)
  and (select j->>'kind' = 'call' from public.push_job((select value from private.app_secret where name = 'push_key'), 'message', (select id from public.messages where call_id = t.id('h3'))) j));
delete from auth.users where id = t.id('kB');
select t.is('xóa tài khoản thì xóa cả cuộc gọi', not exists (select 1 from private.calls where t.id('kB') in (caller_id, callee_id)));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
