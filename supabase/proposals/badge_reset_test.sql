-- Kiểm thử badge_reset.sql. Chạy trên database chưa vá thì có mục hỏng: đó là bằng chứng. HH1: chủ quán; HHQ: quản trị viên (cũng có một quán).
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['HH1','HHQ']) k on conflict do nothing;
insert into public.user_roles values (t.id('HH1'), 'merchant'), (t.id('HHQ'), 'admin') on conflict do nothing;
create function t.hh(p jsonb default '{}') returns jsonb language sql stable as $$ select '{"name":"Phở Huy Hiệu","store_type":"Quán ăn","area":"taipa","address":"Rua do Cunha 1","phone":"+853 6300 0001","whatsapp":"+853 6300 0002","latitude":22.1535,"longitude":113.5571}'::jsonb || p $$;
-- Đưa quán h1 về bản gốc (cộng p_goc), quản trị viên cấp dấu, rồi chủ quán lưu với thay đổi p: còn dấu không?
create function t.con_dau(p jsonb, p_goc jsonb default '{"area_only":false}') returns boolean language plpgsql as $$
begin
  perform t.login('HH1'); perform public.save_store(t.id('h1'), t.hh(p_goc));
  perform t.login('HHQ'); perform public.set_store_verified(t.id('h1'), true);
  perform t.login('HH1'); perform public.save_store(t.id('h1'), t.hh(p_goc || p));
  return (select is_verified from public.stores where id = t.id('h1'));
end $$;
grant execute on function t.hh(jsonb), t.con_dau(jsonb, jsonb) to anon, authenticated;

select t.login('HH1'); select public.save_store(t.id('h1'), t.hh());
select t.is('lưu lại y nguyên: giữ dấu', t.con_dau('{}'));
select t.is('sửa mô tả, giờ mở cửa, liên kết: giữ dấu', t.con_dau('{"description":"Phở nấu mỗi sáng","zalo_url":"https://zalo.me/85363000001","opening_hours":[[["07:00","21:00"]],[],[],[],[],[],[]]}'));
select t.is('viết lại số điện thoại khác kiểu, thêm khoảng trắng vào địa chỉ: giữ dấu', t.con_dau('{"phone":"+85363000001","whatsapp":"+853-6300-0002","address":"  Rua do Cunha 1 "}'));
select t.is('đổi tên: mất dấu (như trước)', not t.con_dau('{"name":"Phở Khác"}'));
select t.is('đổi số điện thoại: mất dấu', not t.con_dau('{"phone":"+853 6311 9999"}'));
select t.is('đổi số WhatsApp: mất dấu', not t.con_dau('{"whatsapp":"+853 6311 9999"}'));
select t.is('bỏ trống số WhatsApp: mất dấu', not t.con_dau('{"whatsapp":null}'));
select t.is('đổi địa chỉ: mất dấu', not t.con_dau('{"address":"Rua do Regedor 9"}'));
select t.is('dời ghim: mất dấu', not t.con_dau('{"latitude":22.1601}'));
select t.is('bỏ ghim: mất dấu', not t.con_dau('{"latitude":null,"longitude":null}'));
select t.is('quán chưa có ghim, ghim lần đầu: giữ dấu', t.con_dau('{"latitude":22.1535,"longitude":113.5571}', '{"area_only":false,"latitude":null,"longitude":null}'));
select t.is('đổi khu: mất dấu', not t.con_dau('{"area":"peninsula"}'));
select t.is('đổi nghề: mất dấu', not t.con_dau('{"store_type":"Tiệm tóc"}'));
select t.is('chuyển sang làm tại nhà (địa chỉ và ghim bị xóa): mất dấu', not t.con_dau('{"area_only":true}'));
select t.is('đang làm tại nhà, ứng dụng gửi lại địa chỉ cũ mà máy chủ vẫn bỏ: giữ dấu', t.con_dau('{}', '{"area_only":true}'));
select t.is('thôi làm tại nhà, ghi lại địa chỉ: mất dấu', not t.con_dau('{"area_only":false}', '{"area_only":true}'));

-- Mất dấu thì lượt nổi trên bản đồ cũng tắt, như khi đổi tên.
select t.login('HHQ'); select public.set_store_verified(t.id('h1'), true);
select t.login('HH1'); select public.save_store(t.id('h1'), t.hh('{"area_only":false}'));
select t.login('HHQ'); select public.set_store_verified(t.id('h1'), true);
select t.login('HH1'); select public.boost_store(t.id('h1'));
select t.is('đang nổi', (select boost_until > now() from public.stores where id = t.id('h1')));
select public.save_store(t.id('h1'), t.hh('{"phone":"+853 6322 0000"}'));
select t.is('đổi số điện thoại: thôi nổi', (select boost_until is null and not is_verified from public.stores where id = t.id('h1')));
-- Ghi thẳng qua API, không qua save_store.
select t.login('HHQ'); select public.set_store_verified(t.id('h1'), true);
select t.login('HH1'); update public.stores set area_only = true where id = t.id('h1'); reset role;
select t.is('bật làm tại nhà bằng lệnh sửa thẳng: mất dấu', (select not is_verified and address = '' and latitude is null from public.stores where id = t.id('h1')));
select t.login('HH1'); select t.is('chủ quán không tự cấp lại dấu được', t.code($$update public.stores set is_verified = true where id = t.id('h1')$$) = '42501');
select t.is('quán chưa xác minh sửa gì cũng được', t.code($$select public.save_store(t.id('h1'), t.hh('{"phone":"+853 6333 0000","address":"Rua 2","store_type":"Tạp hóa"}'))$$) = 'ok');

-- Quản trị viên: cấp dấu rồi sửa quán của chính mình thì dấu còn; cấp dấu cho quán vừa đổi số thì dấu đứng.
select t.login('HHQ'); select public.save_store(t.id('h9'), t.hh('{"name":"Quán của quản trị viên"}')); select public.set_store_verified(t.id('h9'), true);
select public.save_store(t.id('h9'), t.hh('{"name":"Quán của quản trị viên","phone":"+853 6344 0000","address":"Rua 3"}'));
select t.is('quản trị viên sửa quán: dấu vừa cấp còn nguyên', (select is_verified and phone = '+853 6344 0000' from public.stores where id = t.id('h9')));
select public.set_store_verified(t.id('h1'), true);
select t.is('quản trị viên cấp lại sau khi chủ quán đổi số: có dấu', (select is_verified from public.stores where id = t.id('h1')));
reset role; select set_config('request.jwt.claim.sub', '', false);
update public.stores set phone = '+853 6355 0000' where id = t.id('h1');
select t.is('máy chủ (Dashboard) sửa: giữ dấu', (select is_verified from public.stores where id = t.id('h1')));
select 'LỖI: ' || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
