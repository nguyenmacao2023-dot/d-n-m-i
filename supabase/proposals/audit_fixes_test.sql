-- Kiểm thử audit_fixes.sql. PA, PB và PC, PD: hai cặp đã chấp nhận nhau; PTG: thương gia; PQT: quản trị viên.
reset role; truncate t.log; delete from private.throttle; delete from private.calls;
insert into auth.users (id) select t.id(k) from unnest(array['PA','PB','PC','PD','PTG','PQT']) k;
insert into public.user_roles values (t.id('PTG'), 'merchant'), (t.id('PQT'), 'admin');
insert into public.conversations (id, buyer_id, seller_id, last_message_at) values (t.id('pab'), t.id('PA'), t.id('PB'), now()), (t.id('pcd'), t.id('PC'), t.id('PD'), now());
insert into private.chat_pairs (low, high, requester_id, status) select least(a, b), greatest(a, b), a, 'accepted' from (values (t.id('PA'), t.id('PB')), (t.id('PC'), t.id('PD'))) v(a, b);
create function t.pcu() returns void language sql security definer as $$ update private.calls set created_at = created_at - interval '2 minutes', seen_at = seen_at - interval '2 minutes' where status <> 'ended' $$;
create function t.pan(k text) returns boolean language sql security definer as $$ select is_hidden from public.listings where id = t.id(k) $$;
grant execute on function t.pcu(), t.pan(text) to authenticated;

select t.login('PA');
select t.is('PA gửi tin mang mã X', t.code($$select public.send_message(p_conversation => t.id('pab'), p_body => 'x', p_client_id => t.id('X'))$$) = 'ok');
select t.is('PA gọi cũng bằng mã X', t.code($$select public.start_call(t.id('X'), t.id('pab'), 'v=0')$$) = 'ok');
select t.pcu();
select t.login('PC');
select t.is('người không liên quan vẫn gọi được', t.code($$select public.start_call(t.id('Y'), t.id('pcd'), 'v=0')$$) = 'ok');
select t.login('PD');
select t.is('người không liên quan vẫn nhận được', t.code($$select * from public.incoming_call()$$) = 'ok');
select t.login('PB');
select t.is('nạn nhân vẫn chặn được', t.code($$insert into public.user_blocks (blocker_id, blocked_id) values (t.id('PB'), t.id('PA'))$$) = 'ok');
select t.is('cuộc gọi kẹt đã ghi đúng một dòng', (select count(*) from public.messages where call_id = t.id('X')) = 1);

select t.login('PTG');
select t.is('mở cửa hàng, đăng ba tin', t.code($$select public.save_store(t.id('ps'), t.shop())$$) = 'ok' and t.code($$select public.save_listing(t.id('p1'), t.data('5') || jsonb_build_object('store_id', t.id('ps')), '{}')$$) = 'ok'
  and t.code($$select public.save_listing(t.id('p2'), t.data('5') || jsonb_build_object('store_id', t.id('ps')), '{}')$$) = 'ok' and t.code($$select public.save_listing(t.id('p3'), t.data('5'), '{}')$$) = 'ok');
select t.is('giá NaN bị từ chối', t.code($$update public.listings set price = 'NaN' where id = t.id('p1')$$) = '23514');
select t.is('tin không giá vẫn được', t.code($$update public.listings set price = null where id = t.id('p1')$$) = 'ok');
select t.login('PQT');
select t.is('ẩn riêng tin p2, rồi ẩn cửa hàng', t.code($$select public.moderate_content('listing', t.id('p2'), true)$$) = 'ok' and t.code($$select public.moderate_content('store', t.id('ps'), true)$$) = 'ok' and t.pan('p1') and t.pan('p2'));
select t.login('PTG');
select t.is('cửa hàng ẩn không đăng thêm tin', t.code($$select public.save_listing(t.id('p4'), t.data('5') || jsonb_build_object('store_id', t.id('ps')), '{}')$$) = '42501');
select t.is('cửa hàng ẩn không nhận tin cũ chuyển sang', t.code($$select public.save_listing(t.id('p3'), t.data('5') || jsonb_build_object('store_id', t.id('ps')), '{}')$$) = '42501');
select t.is('tin đã gắn sẵn vẫn sửa được', t.code($$select public.save_listing(t.id('p1'), t.data('6') || jsonb_build_object('store_id', t.id('ps')), '{}')$$) = 'ok' and t.pan('p1'));
select t.is('không tự sửa được dấu ẩn', t.code($$update public.listings set hidden_by_store = true where id = t.id('p2')$$) in ('42501', '42703'));
select t.login('PQT');
select t.is('bỏ ẩn cửa hàng: tin thường hiện lại', t.code($$select public.moderate_content('store', t.id('ps'), false)$$) = 'ok' and not t.pan('p1'));
select t.is('tin vi phạm vẫn ẩn', t.pan('p2'));
select t.is('ẩn cửa hàng, ẩn riêng p1, bỏ ẩn cửa hàng: p1 vẫn ẩn', t.code($$select public.moderate_content('store', t.id('ps'), true)$$) = 'ok' and t.code($$select public.moderate_content('listing', t.id('p1'), true)$$) = 'ok' and t.code($$select public.moderate_content('store', t.id('ps'), false)$$) = 'ok' and t.pan('p1'));
select t.is('bỏ ẩn riêng được', t.code($$select public.moderate_content('listing', t.id('p2'), false)$$) = 'ok' and not t.pan('p2'));
reset role;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
