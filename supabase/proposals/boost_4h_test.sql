-- Kiểm thử boost_4h.sql (chạy trên database đã có merchant_pages.sql). CHU: thương gia chủ quán; KHAC: thương gia khác; SEP: quản trị viên.
reset role; truncate t.log; delete from private.throttle;
select exists (select 1 from pg_proc where proname = 'unboost_store') as da_va \gset
\if :da_va
\else
  select 'LỖI: chưa tắt nổi được, và mỗi lượt vẫn sáng 24 giờ';
  \quit
\endif
insert into auth.users (id) select t.id(k) from unnest(array['CHU','KHAC','SEP']) k on conflict do nothing;
insert into public.user_roles values (t.id('CHU'), 'merchant'), (t.id('KHAC'), 'merchant'), (t.id('SEP'), 'admin') on conflict do nothing;

select t.login('CHU');
select public.save_store(t.id('b1'), '{"name":"Quán Một","store_type":"Quán ăn","area":"taipa","address":"Rua 1","phone":"+853 0000 0001","latitude":22.19,"longitude":113.54}');
select t.login('SEP'); select public.set_store_verified(t.id('b1'), true);
select t.login('CHU');
select t.is('cho nổi được', t.code($$select public.boost_store(t.id('b1'))$$) = 'ok');
select t.is('mỗi lượt sáng đúng 4 giờ', (select boost_until between now() + interval '3 hours 59 minutes' and now() + interval '4 hours' from public.stores where id = t.id('b1')));
select t.login('KHAC');
select t.is('người khác không tắt hộ được', t.code($$select public.unboost_store(t.id('b1'))$$) = '42501');
select t.login('guest');
select t.is('khách không gọi được tắt nổi', t.code($$select public.unboost_store(t.id('b1'))$$) = '42501');
select t.login('CHU');
select t.is('chủ tắt nổi được', t.code($$select public.unboost_store(t.id('b1'))$$) = 'ok');
select t.is('tắt xong thì hết sáng, lượt hôm nay vẫn tính là đã dùng', (select boost_until is null and boost_day = (now() at time zone 'Asia/Macau')::date from public.stores where id = t.id('b1')));
select t.is('tắt rồi không bấm lại được trong ngày', t.code($$select public.boost_store(t.id('b1'))$$) = 'CB013');
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
