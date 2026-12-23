-- Ảnh trong chat. MUA, BAN: hai người trò chuyện; LA: người lạ; QTR, QT2: quản trị viên.
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle; delete from public.reports;
insert into auth.users (id) values (t.id('MUA')), (t.id('BAN2')), (t.id('LA')), (t.id('QTR')), (t.id('QT2')); insert into public.user_roles values (t.id('QTR'), 'admin'), (t.id('QT2'), 'admin');
create function t.tep(k text, n text) returns text language sql as $$ select t.id(k)::text || '/' || n || '.jpg' $$;
create function t.tai(p text) returns text language sql as $$ select t.code(format('insert into storage.objects (bucket_id, name) values (''chat-images'', %L)', p)) $$;
create function t.thay(p text) returns boolean language sql as $$ select exists (select 1 from storage.objects where bucket_id = 'chat-images' and name = p) $$;
create function t.gui(p_body text, k text, p text) returns text language sql as $$ select t.code(format('select public.send_message((select id from cuoc), %L, t.id(%L), %L)', p_body, k, p)) $$;
grant execute on function t.tep(text, text), t.tai(text), t.thay(text), t.gui(text, text, text) to anon, authenticated;

select t.login('BAN2'); select public.save_listing(t.id('hang'), t.data('5'), '{}');
select t.login('MUA'); create temp table cuoc as select public.start_conversation(t.id('hang')) as id; grant select on cuoc to anon, authenticated;
reset role; insert into private.chat_pairs (low, high, requester_id, status) values (least(t.id('MUA'), t.id('BAN2')), greatest(t.id('MUA'), t.id('BAN2')), t.id('MUA'), 'accepted'); select t.login('MUA'); -- hai bên đã chấp nhận nhau (99d thử phần yêu cầu)
select t.is('tải lên thư mục của mình', t.tai(t.tep('MUA', 'a1')) = 'ok');
select t.is('không tải lên thư mục người khác', t.tai(t.tep('BAN2', 'x')) = '42501');
select t.is('chưa có trong kho thì không gửi được', t.gui('', 'k0', t.tep('MUA', 'khong-co')) = '22023');
select t.is('gửi ảnh không chữ', t.gui('', 'k1', t.tep('MUA', 'a1')) = 'ok');
select t.is('gửi lại không lặp', t.gui('', 'k1', t.tep('MUA', 'a1')) = 'ok' and (select count(*) from public.messages) = 1);
select t.is('một tệp không dùng cho hai tin', t.gui('', 'k2', t.tep('MUA', 'a1')) = '23505');
select t.is('không ảnh không chữ', t.gui('  ', 'k3', null) = '23514');
select t.tai(t.tep('MUA', 'a2')); select t.is('ảnh kèm chữ', t.gui('Còn mẫu này không', 'k4', t.tep('MUA', 'a2')) = 'ok');
select t.is('bản cũ gửi ba tham số vẫn chạy', t.code($$select public.send_message(p_conversation => (select id from cuoc), p_body => 'chữ thường', p_client_id => t.id('k5'))$$) = 'ok');
delete from storage.objects where name = t.tep('MUA', 'a1'); select t.is('ảnh đã gửi không xóa được', t.thay(t.tep('MUA', 'a1')));
update storage.objects set name = t.tep('MUA', 'trao') where name = t.tep('MUA', 'a1'); select t.is('ảnh đã gửi không đổi được', t.thay(t.tep('MUA', 'a1')));
select t.tai(t.tep('MUA', 'bo')); delete from storage.objects where name = t.tep('MUA', 'bo'); select t.is('ảnh chưa gửi thì bỏ được', not t.thay(t.tep('MUA', 'bo')));
select t.tai(t.tep('MUA', 'kin'));

select t.login('BAN2');
select t.is('người bán xem được ảnh đã gửi', t.thay(t.tep('MUA', 'a1')) and t.thay(t.tep('MUA', 'a2'))); select t.is('không thấy ảnh chưa gửi', not t.thay(t.tep('MUA', 'kin')));
select t.is('không gửi được tệp của người kia', t.gui('', 'k6', t.tep('MUA', 'kin')) = '23514');
delete from storage.objects where name = t.tep('MUA', 'a1'); select t.is('người nhận không xóa được', t.thay(t.tep('MUA', 'a1')));
select t.is('hộp thư: tin cuối và số chưa đọc', (select last_body = 'chữ thường' and unread = 3 from public.my_conversations()));
select t.tai(t.tep('BAN2', 'b1')); select t.gui('', 'k7', t.tep('BAN2', 'b1'));

select t.login('LA'); select t.is('người lạ không thấy tệp nào', not exists (select 1 from storage.objects where bucket_id = 'chat-images')); select t.is('người lạ không gửi được', t.gui('', 'k8', null) = '42501');
reset role; select set_config('request.jwt.claim.sub', '', false); set role anon; select t.is('khách không thấy', not exists (select 1 from storage.objects where bucket_id = 'chat-images')); select t.is('khách không tải lên được', t.tai(t.tep('MUA', 'kh')) = '42501');

-- Báo cáo một tin: chỉ mở được đúng ảnh đó, sau khi đã ghi nhật ký.
select t.login('BAN2'); insert into public.reports (reporter_id, target_type, target_id, reason) select t.id('BAN2'), 'message', id, 'abuse' from public.messages where image_path = t.tep('MUA', 'a1');
reset role; create temp table don as select id, target_type from public.reports; grant select on don to authenticated;
select t.login('QTR'); select t.is('có báo cáo nhưng chưa mở thì chưa thấy', not t.thay(t.tep('MUA', 'a1')));
select t.is('mở đúng một tin có ảnh', (select count(*) = 1 and min(image_path) = t.tep('MUA', 'a1') from public.admin_report_chat((select id from don))));
select t.is('mở rồi thì thấy ảnh đó, không thấy ảnh khác', t.thay(t.tep('MUA', 'a1')) and not t.thay(t.tep('MUA', 'a2')) and not t.thay(t.tep('BAN2', 'b1')) and not t.thay(t.tep('MUA', 'kin')));
select t.login('QT2'); select t.is('quản trị viên khác chưa mở thì không thấy', not t.thay(t.tep('MUA', 'a1')));
select t.login('QTR'); select public.review_report((select id from don), 'resolved'); select t.is('đóng báo cáo thì hết xem', not t.thay(t.tep('MUA', 'a1')));
-- Báo cáo cả cuộc: tối đa 20 tin cuối.
reset role;
update public.messages set created_at = created_at - interval '1 hour' where image_path = t.tep('MUA', 'a1');
insert into public.messages (conversation_id, sender_id, body, client_id, created_at) select (select id from cuoc), t.id('MUA'), 'thêm ' || i, gen_random_uuid(), now() - interval '30 minutes' + i * interval '1 second' from generate_series(1, 17) i;
select t.login('BAN2'); insert into public.reports (reporter_id, target_type, target_id, reason) values (t.id('BAN2'), 'conversation', (select id from cuoc), 'spam');
reset role; truncate don; insert into don select id, target_type from public.reports where target_type = 'conversation';
select t.login('QTR'); select t.is('cuộc trò chuyện: 20 tin, có ảnh', (select count(*) = 20 and count(image_path) = 2 from public.admin_report_chat((select id from don))));
select t.is('ảnh cũ hơn 20 tin thì không mở được', t.thay(t.tep('MUA', 'a2')) and t.thay(t.tep('BAN2', 'b1')) and not t.thay(t.tep('MUA', 'a1')));
reset role; select t.is('nhật ký đủ hai lần', (select count(*) from private.chat_access_log where admin_id = t.id('QTR')) = 2);

-- Giới hạn tải lên
insert into storage.objects (bucket_id, name) select 'chat-images', t.tep('LA', 'n' || i) from generate_series(1, 59) i;
select t.login('LA'); select t.is('giới hạn 60 ảnh mỗi giờ', t.tai(t.tep('LA', 'm1')) = 'ok' and t.tai(t.tep('LA', 'm2')) = '42501');
select t.is('kho ảnh khác không bị ảnh hưởng', t.code(format('insert into storage.objects (bucket_id, name) values (''post-images'', %L)', t.tep('LA', 'p1'))) = 'ok');
reset role; select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
