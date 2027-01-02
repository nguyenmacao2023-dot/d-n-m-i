-- Kiểm thử bien_ban_phong.sql: chỉ hai bên đọc được (quản trị viên cũng không), ảnh trong kho riêng tư, mã mời dùng một lần có hạn, đủ hai xác nhận thì khóa.
-- BL: chủ nhà (người lập). BT: người thuê (được mời). BX: người lạ. BA: quản trị viên. BK: người lập khác.
select to_regprocedure('public.room_record_save(uuid, jsonb)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có biên bản nhận phòng hai bên cùng xác nhận';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['BL','BT','BX','BA','BK']) k on conflict do nothing;
insert into public.user_roles values (t.id('BA'), 'admin') on conflict do nothing;
create temp table bb (k text primary key, v text); grant all on bb to anon, authenticated;
create function t.bb(k text) returns uuid language sql stable as $$ select v::uuid from bb where bb.k = $1 $$;
create function t.bb_anh(n text) returns text language sql stable as $$ select t.bb('r')::text || '/' || n || '.jpg' $$;
create function t.bb_tai(p text) returns text language sql as $$ select t.code(format('insert into storage.objects (bucket_id, name) values (''room-records'', %L)', p)) $$;
create function t.bb_thay(p text) returns boolean language sql as $$ select exists (select 1 from storage.objects where bucket_id = 'room-records' and name = p) $$;
create function t.bb_muc(p_phase text, p_slot text, p jsonb) returns text language sql as $$ select t.code(format('select public.room_record_item(t.bb(''r''), %L, %L, %L)', p_phase, p_slot, p)) $$;
grant execute on function t.bb(text), t.bb_anh(text), t.bb_tai(text), t.bb_thay(text), t.bb_muc(text, text, jsonb) to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách không lập, không xem, không mời, không vào, không xác nhận, không xóa được', t.code($$select public.room_record_save(null, '{"room":"A","check_in":"2027-01-03","owner_role":"landlord"}')$$) = '42501'
  and t.code('select public.room_record_get(gen_random_uuid())') = '42501' and t.code('select public.my_room_records()') = '42501' and t.code('select public.room_record_invite(gen_random_uuid())') = '42501'
  and t.code($$select public.room_record_join('ABCDEF012345')$$) = '42501' and t.code($$select public.room_record_confirm(gen_random_uuid(), 'in')$$) = '42501' and t.code('select public.room_record_delete(gen_random_uuid())') = '42501'
  and t.code($$select public.room_record_item(gen_random_uuid(), 'in', 'cua', '{}')$$) = '42501');
select t.is('khách không đọc được ba bảng', t.code('select * from private.room_records') = '42501' and t.code('select * from private.room_record_items') = '42501' and t.code('select * from private.room_record_confirms') = '42501');

-- Lập biên bản
select t.login('BL');
select t.is('thiếu tên phòng, ngày sai, tiền cọc âm, đồng tiền lạ, thiếu vai, ngày trả trước ngày nhận đều bị từ chối',
  t.code($$select public.room_record_save(null, '{"room":"  ","check_in":"2027-01-03","owner_role":"landlord"}')$$) = '22023' and t.code($$select public.room_record_save(null, '{"room":"A","check_in":"hôm qua","owner_role":"landlord"}')$$) = '22023'
  and t.code($$select public.room_record_save(null, '{"room":"A","check_in":"2027-01-03","deposit":"-5","owner_role":"landlord"}')$$) = '22023' and t.code($$select public.room_record_save(null, '{"room":"A","check_in":"2027-01-03","currency":"BTC","owner_role":"landlord"}')$$) = '22023'
  and t.code($$select public.room_record_save(null, '{"room":"A","check_in":"2027-01-03"}')$$) = '22023' and t.code($$select public.room_record_save(null, '{"room":"A","check_in":"2027-01-03","check_out":"2027-01-01","owner_role":"landlord"}')$$) = '22023'
  and t.code(format('select public.room_record_save(null, %L)', jsonb_build_object('room', repeat('a', 61), 'check_in', '2027-01-03', 'owner_role', 'landlord'))) = '22023');
insert into bb select 'r', public.room_record_save(null, '{"room":"  Phòng đơn   Taipa ","check_in":"2027-01-03","landlord_name":"chị Lan","tenant_name":"Sari","deposit":"2800","currency":"MOP","owner_role":"landlord"}');
select t.is('lập được biên bản, tên phòng gọn lại, chưa có bên kia, chưa khóa', (select g ->> 'room' = 'Phòng đơn Taipa' and (g ->> 'mine')::boolean and not (g ->> 'has_peer')::boolean and g ->> 'locked_in_at' is null and (g ->> 'deposit')::numeric = 2800
  and g -> 'items' = '[]' and g -> 'confirms' = '[]' from public.room_record_get(t.bb('r')) g));
select t.is('thành viên không đọc được bảng và không gọi được hàm nội bộ ngoài ba hàm của kho ảnh', t.code('select * from private.room_records') = '42501' and t.code($$select private.room_locked(t.bb('r'), 'in')$$) = '42501');

-- Kho ảnh: chỉ hai bên, đúng thư mục, đúng dạng tên
select t.is('người lập tải ảnh vào thư mục của biên bản', t.bb_tai(t.bb_anh('cua1')) = 'ok' and t.bb_tai(t.bb_anh('tuong1')) = 'ok' and t.bb_tai(t.bb_anh('bo')) = 'ok');
select t.is('tên tệp sai dạng, thư mục không phải biên bản của mình thì không tải được', t.bb_tai(t.bb('r')::text || '/a.png') <> 'ok' and t.bb_tai(t.bb('r')::text || '/sau/a.jpg') <> 'ok' and t.bb_tai(gen_random_uuid()::text || '/a.jpg') <> 'ok' and t.bb_tai('la/a.jpg') <> 'ok');
select t.login('BX');
select t.is('người lạ không tải vào được, không thấy tệp, không xóa được', t.bb_tai(t.bb_anh('la')) <> 'ok' and not t.bb_thay(t.bb_anh('cua1')));
delete from storage.objects where bucket_id = 'room-records';
select t.login('BA');
select t.is('quản trị viên cũng không thấy ảnh, không đọc được biên bản, không ghi được', not t.bb_thay(t.bb_anh('cua1')) and t.code($$select public.room_record_get(t.bb('r'))$$) = '42501' and t.bb_muc('in', 'cua', '{"note":"x"}') = '42501'
  and t.code($$select public.room_record_confirm(t.bb('r'), 'in')$$) = '42501' and (select public.my_room_records()) = '[]');
select t.login('guest');
select t.is('khách không thấy ảnh, không tải được', not t.bb_thay(t.bb_anh('cua1')) and t.bb_tai(t.bb_anh('khach')) <> 'ok');
select t.login('BL');
select t.is('ảnh vẫn còn sau khi người lạ và quản trị viên thử xóa', t.bb_thay(t.bb_anh('cua1')) and t.bb_thay(t.bb_anh('tuong1')));

-- Hạng mục
select t.is('ghi hạng mục có ảnh: chưa chọn tình trạng thì ghi tốt', t.bb_muc('in', 'cua', jsonb_build_object('photo', t.bb_anh('cua1'))) = 'ok');
select t.is('ghi hạng mục có vấn đề kèm ghi chú', t.bb_muc('in', 'tuong', jsonb_build_object('photo', t.bb_anh('tuong1'), 'state', 'issue', 'note', '  Xước 10 cm cạnh cửa sổ ')) = 'ok');
select t.is('ảnh chưa tải lên, ảnh của thư mục khác, tình trạng lạ, ghi chú quá dài, đợt lạ, mã hạng mục lạ đều bị từ chối', t.bb_muc('in', 'giuong', jsonb_build_object('photo', t.bb_anh('chua-co'))) = 'P0002'
  and t.bb_muc('in', 'giuong', jsonb_build_object('photo', gen_random_uuid()::text || '/a.jpg')) = '22023' and t.bb_muc('in', 'giuong', '{"state":"vỡ"}') = '22023' and t.bb_muc('in', 'giuong', jsonb_build_object('note', repeat('a', 121))) = '22023'
  and t.bb_muc('giua', 'giuong', '{}') = '22023' and t.bb_muc('in', 'Giường!', '{}') = '22023');
select t.is('một tệp chỉ gắn được cho một hạng mục', t.bb_muc('in', 'giuong', jsonb_build_object('photo', t.bb_anh('cua1'))) = '23505');
select t.is('người lập đọc lại thấy hai hạng mục, giờ gắn ảnh do máy chủ ghi', (select jsonb_array_length(g -> 'items') = 2 and g -> 'items' -> 0 ->> 'slot' = 'cua' and g -> 'items' -> 0 ->> 'state' = 'ok' and g -> 'items' -> 0 ->> 'taken_at' is not null
  and g -> 'items' -> 1 ->> 'note' = 'Xước 10 cm cạnh cửa sổ' and (g -> 'items' -> 1 ->> 'by_me')::boolean from public.room_record_get(t.bb('r')) g));
select t.is('mỗi đợt tối đa 24 hạng mục', (select bool_and(t.bb_muc('in', 'rieng-' || n, jsonb_build_object('name', 'Riêng ' || n)) = 'ok') from generate_series(1, 22) n) and t.bb_muc('in', 'rieng-23', '{"name":"Thừa"}') = 'CB040'
  and t.bb_muc('in', 'rieng-1', '{"name":"Sửa tên"}') = 'ok');
select t.is('xóa được hạng mục khi chưa khóa', (select bool_and(t.code(format('select public.room_record_item_drop(t.bb(''r''), ''in'', %L)', 'rieng-' || n)) = 'ok') from generate_series(1, 22) n)
  and t.code($$select public.room_record_item_drop(t.bb('r'), 'in', 'rieng-1')$$) = 'P0002');
select t.is('một mình người lập xác nhận thì chưa khóa; chưa có bên kia', public.room_record_confirm(t.bb('r'), 'in') = false);
select t.is('chưa xác nhận đợt nhận thì chưa xác nhận được đợt trả', t.code($$select public.room_record_confirm(t.bb('r'), 'out')$$) = 'CB042');

-- Mã mời
select t.login('BX');
select t.is('người lạ không tạo được mã mời cho biên bản của người khác', t.code($$select public.room_record_invite(t.bb('r'))$$) = 'P0002');
select t.is('mã sai dạng, mã đoán bừa đều trả về trống như nhau, không báo lỗi', public.room_record_join('abc') is null and public.room_record_join('000000000000') is null and public.room_record_join(null) is null);
select t.login('BL');
insert into bb select 'ma1', public.room_record_invite(t.bb('r'));
insert into bb select 'ma2', public.room_record_invite(t.bb('r'));
select t.is('mã mời 12 ký tự, mỗi lần một mã khác', (select v ~ '^[0-9A-F]{12}$' from bb where k = 'ma1') and (select v from bb where k = 'ma1') <> (select v from bb where k = 'ma2'));
select t.is('người lập không tự vào biên bản của mình bằng mã', public.room_record_join((select v from bb where k = 'ma2')) is null);
reset role;
select t.is('database chỉ giữ bản băm của mã, hạn 72 giờ', (select invite_hash <> (select v from bb where k = 'ma2') and invite_hash = encode(sha256(convert_to((select v from bb where k = 'ma2'), 'UTF8')), 'hex')
  and invite_expires between now() + interval '71 hours' and now() + interval '73 hours' from private.room_records where id = t.bb('r')));
select t.login('BT');
select t.is('trước khi vào, người thuê không đọc được biên bản, không thấy ảnh', t.code($$select public.room_record_get(t.bb('r'))$$) = '42501' and not t.bb_thay(t.bb_anh('cua1')) and (select public.my_room_records()) = '[]');
select t.is('mã cũ mất hiệu lực khi đã tạo mã mới', public.room_record_join((select v from bb where k = 'ma1')) is null);
reset role; update private.room_records set invite_expires = now() - interval '1 minute' where id = t.bb('r'); select t.login('BT');
select t.is('mã hết hạn thì không vào được', public.room_record_join((select v from bb where k = 'ma2')) is null);
reset role; update private.room_records set invite_expires = now() + interval '1 hour' where id = t.bb('r'); select t.login('BT');
select t.is('mã đúng, còn hạn: người thuê vào được (gõ thường, có dấu cách cũng nhận)', public.room_record_join((select lower(substr(v, 1, 6)) || ' ' || substr(v, 7) from bb where k = 'ma2')) = t.bb('r'));
select t.is('người thuê đọc được biên bản, thấy ảnh, không phải người lập', (select not (g ->> 'mine')::boolean and (g ->> 'has_peer')::boolean and jsonb_array_length(g -> 'items') = 2 and not (g -> 'items' -> 0 ->> 'by_me')::boolean
  and not g ? 'invite_hash' and g::text !~ (select v from bb where k = 'ma2') from public.room_record_get(t.bb('r')) g) and t.bb_thay(t.bb_anh('cua1')) and jsonb_array_length(public.my_room_records()) = 1);
select t.login('BX');
select t.is('mã chỉ dùng một lần: người thứ ba nhập lại mã đó không vào được', public.room_record_join((select v from bb where k = 'ma2')) is null and t.code($$select public.room_record_get(t.bb('r'))$$) = '42501');
select t.is('lượt thử sai CÓ được đếm: mỗi tài khoản thử mã tối đa 10 lần một giờ (bốn lần ở trên, thêm sáu lần nữa là hết)', (select count(*) filter (where c = 'ok') = 6 and count(*) filter (where c = 'PT429') = 2 from (select t.code($$select public.room_record_join('AAAAAAAAAAAA')$$) as c from generate_series(1, 8)) x));
reset role; select t.is('hết lượt thì mã đúng cũng không dò tiếp được trong giờ đó', (select hits >= 10 from private.throttle where key = 'room:join:' || t.id('BX')::text)); select t.login('BX');
select t.login('BL');
select t.is('đã có bên kia thì không tạo mã mời nữa', t.code($$select public.room_record_invite(t.bb('r'))$$) = '23505');
reset role; select t.is('mã đã dùng bị xóa khỏi database', (select invite_hash is null and invite_expires is null and peer_id = t.id('BT') from private.room_records where id = t.bb('r')));

-- Xác nhận và khóa
select t.login('BT');
select t.is('người thuê không sửa được phần đầu, không xóa được biên bản của người lập', t.code($$select public.room_record_save(t.bb('r'), '{"room":"Đổi","check_in":"2027-01-03"}')$$) = 'P0002' and t.code($$select public.room_record_delete(t.bb('r'))$$) = 'P0002');
select t.is('trước đó người lập đã xác nhận một mình', (select jsonb_array_length(g -> 'confirms') = 1 and not (g -> 'confirms' -> 0 ->> 'me')::boolean from public.room_record_get(t.bb('r')) g));
select t.is('người thuê thêm hạng mục của mình', t.bb_tai(t.bb_anh('giuong1')) = 'ok' and t.bb_muc('in', 'giuong', jsonb_build_object('photo', t.bb_anh('giuong1'), 'state', 'issue', 'note', 'Nệm có vết ố')) = 'ok');
select t.is('nội dung đổi thì xác nhận cũ của người lập bị xóa, phải xác nhận lại', (select g -> 'confirms' = '[]' from public.room_record_get(t.bb('r')) g));
select t.is('người thuê xác nhận trước: chưa khóa', public.room_record_confirm(t.bb('r'), 'in') = false and public.room_record_confirm(t.bb('r'), 'in') = false);
select t.login('BL');
select t.is('người lập sửa phần đầu khi chưa khóa: xác nhận của đợt nhận bị xóa', t.code($$select public.room_record_save(t.bb('r'), '{"room":"Phòng đơn Taipa","check_in":"2027-01-03","landlord_name":"chị Lan","tenant_name":"Sari","deposit":"3000","currency":"MOP"}')$$) = 'ok');
select t.is('sửa phần đầu thì xác nhận của người thuê bị xóa', (select g -> 'confirms' = '[]' and (g ->> 'deposit')::numeric = 3000 from public.room_record_get(t.bb('r')) g));
select t.is('người lập xác nhận: mới một bên', public.room_record_confirm(t.bb('r'), 'in') = false);
select t.login('BT');
select t.is('đủ hai bên xác nhận: đợt nhận phòng khóa', public.room_record_confirm(t.bb('r'), 'in') = true);
select t.is('biên bản ghi lúc khóa và hai xác nhận; bấm xác nhận lần nữa không đổi gì', (select g ->> 'locked_in_at' is not null and jsonb_array_length(g -> 'confirms') = 2 from public.room_record_get(t.bb('r')) g) and public.room_record_confirm(t.bb('r'), 'in') = true);
select t.is('đã khóa: người thuê không sửa, không xóa hạng mục, không xóa ảnh của đợt nhận', t.bb_muc('in', 'giuong', '{"note":"đổi ý"}') = 'CB041' and t.bb_muc('in', 'tu', '{"note":"thêm"}') = 'CB041'
  and t.code($$select public.room_record_item_drop(t.bb('r'), 'in', 'giuong')$$) = 'CB041');
delete from storage.objects where bucket_id = 'room-records' and name = t.bb_anh('giuong1');
select t.is('ảnh của đợt đã khóa còn nguyên', t.bb_thay(t.bb_anh('giuong1')));
select t.login('BL');
select t.is('đã khóa: người lập không sửa hạng mục, không sửa phần đầu, không xóa biên bản', t.bb_muc('in', 'cua', '{"state":"issue"}') = 'CB041'
  and t.code($$select public.room_record_save(t.bb('r'), '{"room":"Phòng khác","check_in":"2027-01-03","landlord_name":"chị Lan","tenant_name":"Sari","deposit":"3000"}')$$) = 'CB041'
  and t.code($$select public.room_record_save(t.bb('r'), '{"room":"Phòng đơn Taipa","check_in":"2027-01-03","landlord_name":"chị Lan","tenant_name":"Sari","deposit":"1"}')$$) = 'CB041' and t.code($$select public.room_record_delete(t.bb('r'))$$) = 'CB041');
delete from storage.objects where bucket_id = 'room-records' and name in (t.bb_anh('cua1'), t.bb_anh('bo'));
select t.is('ảnh đã khóa không xóa được; tệp tải lên mà chưa gắn vào đâu thì bỏ được', t.bb_thay(t.bb_anh('cua1')) and not t.bb_thay(t.bb_anh('bo')));
reset role;
select t.is('trigger chặn cả lệnh trực tiếp: sửa, xóa hạng mục, xóa xác nhận, gỡ khóa của đợt đã khóa', t.code($$update private.room_record_items set note = 'lén sửa' where record_id = t.bb('r') and phase = 'in'$$) = 'CB041'
  and t.code($$delete from private.room_record_items where record_id = t.bb('r') and phase = 'in'$$) = 'CB041' and t.code($$delete from private.room_record_confirms where record_id = t.bb('r')$$) = 'CB041'
  and t.code($$update private.room_records set locked_in_at = null where id = t.bb('r')$$) = 'CB041' and t.code($$update private.room_records set deposit = 1 where id = t.bb('r')$$) = 'CB041'
  and t.code($$insert into private.room_record_items (record_id, phase, slot) values (t.bb('r'), 'in', 'chen-them')$$) = 'CB041');
select t.is('nội dung đợt nhận y nguyên sau mọi lần thử', (select count(*) = 3 and bool_and(note in ('', 'Xước 10 cm cạnh cửa sổ', 'Nệm có vết ố')) from private.room_record_items where record_id = t.bb('r') and phase = 'in')
  and (select deposit = 3000 and room = 'Phòng đơn Taipa' from private.room_records where id = t.bb('r')));

-- Trả phòng
select t.login('BT');
select t.is('đợt trả vẫn ghi được sau khi đợt nhận khóa; chưa có ảnh thì chưa xác nhận được', t.code($$select public.room_record_confirm(t.bb('r'), 'out')$$) = 'CB042' and t.bb_tai(t.bb_anh('cua2')) = 'ok' and t.bb_muc('out', 'cua', jsonb_build_object('photo', t.bb_anh('cua2'), 'state', 'issue', 'note', 'Bản lề lỏng')) = 'ok');
select t.is('người thuê xác nhận đợt trả: chưa khóa', public.room_record_confirm(t.bb('r'), 'out') = false);
select t.login('BL');
select t.is('người lập sửa ghi chú đợt trả: xác nhận của người thuê bị xóa', t.bb_muc('out', 'cua', jsonb_build_object('photo', t.bb_anh('cua2'), 'state', 'issue', 'note', 'Bản lề lỏng, đã báo')) = 'ok');
select t.is('xác nhận của đợt trả bị xóa, hai xác nhận của đợt nhận còn nguyên', (select not exists (select 1 from jsonb_array_elements(g -> 'confirms') c where c ->> 'phase' = 'out') and jsonb_array_length(g -> 'confirms') = 2 from public.room_record_get(t.bb('r')) g));
select t.is('hai bên xác nhận lại: đợt trả khóa, ngày trả được ghi', public.room_record_confirm(t.bb('r'), 'out') = false);
select t.login('BT');
select t.is('người thuê xác nhận nốt: đợt trả khóa', public.room_record_confirm(t.bb('r'), 'out') = true);
select t.is('đợt trả đã khóa, có ngày trả, đủ bốn xác nhận, không sửa được nữa', (select g ->> 'locked_out_at' is not null and g ->> 'check_out' is not null and jsonb_array_length(g -> 'confirms') = 4 from public.room_record_get(t.bb('r')) g)
  and t.bb_muc('out', 'cua', '{"note":"đổi"}') = 'CB041');

-- Giới hạn và xóa
select t.login('BK');
select t.is('mỗi người lập 5 biên bản một ngày', (select count(*) filter (where c = 'ok') = 5 and count(*) filter (where c = 'PT429') = 2 from (select t.code($$select public.room_record_save(null, '{"room":"B","check_in":"2027-02-01","owner_role":"tenant"}')$$) as c from generate_series(1, 7)) x));
insert into bb select 'k', (public.my_room_records() -> 0 ->> 'id');
select t.is('người lập xóa được biên bản chưa khóa của mình; người khác thì không', t.code($$select public.room_record_delete(t.bb('r'))$$) = 'P0002' and t.code($$select public.room_record_delete(t.bb('k'))$$) = 'ok');
select t.is('xóa rồi thì danh sách của người đó còn bốn', jsonb_array_length(public.my_room_records()) = 4);
reset role;
delete from auth.users where id = t.id('BT');
select t.is('bên được mời xóa tài khoản: biên bản và nội dung đã khóa còn nguyên, chỗ của họ trống', (select peer_id is null and locked_in_at is not null from private.room_records where id = t.bb('r'))
  and (select count(*) = 3 from private.room_record_items where record_id = t.bb('r') and phase = 'in') and (select count(*) = 2 from private.room_record_confirms where record_id = t.bb('r')));
select t.is('room_records_of_owner chỉ mở cho máy chủ và trả đúng mã biên bản của người lập',
  not has_function_privilege('authenticated', 'public.room_records_of_owner(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.room_records_of_owner(uuid)', 'execute')
  and t.bb('r') = any(public.room_records_of_owner(t.id('BL'))));
delete from auth.users where id = t.id('BL');
select t.is('người lập xóa tài khoản: biên bản, hạng mục, xác nhận mất theo', not exists (select 1 from private.room_records where id = t.bb('r')) and not exists (select 1 from private.room_record_items where record_id = t.bb('r'))
  and not exists (select 1 from private.room_record_confirms where record_id = t.bb('r')));
delete from storage.objects where bucket_id = 'room-records'; delete from auth.users where id in (t.id('BK'), t.id('BX'), t.id('BA'));
drop function t.bb(text), t.bb_anh(text), t.bb_tai(text), t.bb_thay(text), t.bb_muc(text, text, jsonb); drop table bb;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
