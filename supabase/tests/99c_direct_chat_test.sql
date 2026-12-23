-- Nhắn tin thẳng từ trang cá nhân: DA, DB hồ sơ công khai, DC hồ sơ ẩn, DD người ngoài.
reset role; truncate t.log;
insert into auth.users (id) select t.id(k) from unnest(array['DA','DB','DC','DD']) k;
update public.profiles set is_public = false where id = t.id('DC');
delete from t.v where k like 'd-%';

select t.login('guest');
select t.is('khách không mở được', t.code($$select public.start_direct_conversation(t.id('DB'))$$) = '42501');

select t.login('DA');
select t.is('không nhắn cho chính mình', t.code($$select public.start_direct_conversation(t.id('DA'))$$) = '22023');
select t.is('hồ sơ ẩn thì không mở được', t.code($$select public.start_direct_conversation(t.id('DC'))$$) = 'P0002');
select t.is('người không tồn tại', t.code($$select public.start_direct_conversation(gen_random_uuid())$$) = 'P0002' and t.code($$select public.start_direct_conversation(null)$$) = 'P0002');
insert into t.v values ('d-ab', public.start_direct_conversation(t.id('DB')));
select t.is('mở được và bấm lại không tạo trùng', t.v('d-ab') is not null and public.start_direct_conversation(t.id('DB')) = t.v('d-ab') and (select count(*) from public.conversations) = 1);
select t.is('không có tin đăng kèm theo', (select listing_id is null and listing_title = '' and other_id = t.id('DB') from public.my_conversations(t.v('d-ab'))));
select t.login('DB');
select t.is('người nhận chưa thấy khi chưa có tin nhắn', not exists (select 1 from public.conversations) and not exists (select 1 from public.my_conversations(t.v('d-ab'))));
-- DA mở mà chưa gửi, DB tự bấm Nhắn tin: vẫn cùng một cuộc và DB gửi được.
select t.is('người kia bấm thì dùng chung cuộc đó', public.start_direct_conversation(t.id('DA')) = t.v('d-ab'));
select t.is('và gửi được tin đầu tiên', t.code($$select public.send_message(t.v('d-ab'), 'Chào bạn', t.id('dc1'))$$) = 'ok');
select t.login('DA');
select t.is('bên kia nhận được', (select unread = 1 and other_id = t.id('DB') and last_body = 'Chào bạn' from public.my_conversations()) and public.start_direct_conversation(t.id('DB')) = t.v('d-ab'));
select t.is('trả lời được', t.code($$select public.send_message(t.v('d-ab'), 'Chào lại', t.id('dc2'))$$) = 'ok');
select t.denied('không tự ghi thẳng vào bảng', $$insert into public.conversations (buyer_id, seller_id) values (t.id('DA'), t.id('DD'))$$);
select t.login('DD');
select t.is('người ngoài không đọc được', not exists (select 1 from public.messages) and not exists (select 1 from public.my_conversations(t.v('d-ab'))) and t.code($$select public.send_message(t.v('d-ab'), 'chen', t.id('dc3'))$$) = '42501');

-- Ẩn hồ sơ sau khi đã nhắn: cuộc cũ vẫn mở được.
reset role; update public.profiles set is_public = false where id = t.id('DB');
select t.login('DA');
select t.is('cuộc cũ vẫn mở được', public.start_direct_conversation(t.id('DB')) = t.v('d-ab'));
reset role; update public.profiles set is_public = true where id = t.id('DB');

-- Chặn
select t.login('DD'); insert into public.user_blocks (blocker_id, blocked_id) values (t.id('DD'), t.id('DA'));
select t.login('DA'); select t.is('bị chặn thì không mở được', t.code($$select public.start_direct_conversation(t.id('DD'))$$) = 'CB001');
select t.login('DD'); select t.is('người chặn cũng không mở được', t.code($$select public.start_direct_conversation(t.id('DA'))$$) = 'CB001');

-- Cuộc trò chuyện về tin đã xóa không bị lẫn với cuộc nhắn thẳng.
reset role; insert into public.listings (id, owner_id, category_id, title, price, status) values (t.id('tin-db'), t.id('DB'), 'cong-nghe', 'Loa cũ bán', 5, 'published');
select t.login('DA'); insert into t.v values ('d-tin', public.start_conversation(t.id('tin-db')));
select public.send_message(t.v('d-tin'), 'Còn không', t.id('dc4'));
reset role; delete from public.listings where id = t.id('tin-db');
select t.login('DA');
select t.is('tin đã xóa không lẫn', t.v('d-tin') <> t.v('d-ab') and public.start_direct_conversation(t.id('DB')) = t.v('d-ab') and (select count(*) from public.my_conversations()) = 2);

-- Giới hạn chung 30 cuộc mới mỗi ngày
reset role; insert into auth.users (id) select t.id('dn' || i) from generate_series(1, 35) i;
select t.login('DA');
do $$ declare n int := 0; c text; begin for i in 1..35 loop c := t.code(format($q$select public.start_direct_conversation(t.id('dn%s'))$q$, i)); if c = 'ok' then n := n + 1; end if; end loop;
  perform t.is('một ngày tối đa 30 cuộc mới, tính chung với chat theo tin', c = 'PT429' and n between 28 and 29); end $$;
reset role;
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
