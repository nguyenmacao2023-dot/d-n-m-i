-- Kiểm thử groups.sql: nhóm mở/duyệt vào, giới hạn 2 nhóm tự tạo, quyền trưởng/phó nhóm/admin, bài viết, kèo hẹn có trần người, ghim nhóm tách biệt, báo cáo và ẩn nhóm.
-- GO: trưởng nhóm. GM: thành viên. GH: người xin vào. GA: quản trị viên.
select to_regprocedure('public.group_list(text, text, text, boolean)') is not null as da_co \gset
\if :da_co
\else
  select 'LỖI: chưa có bảng và hàm cho nhóm tương trợ';
  \quit
\endif
reset role; select set_config('request.jwt.claim.sub', '', false); truncate t.log; delete from private.throttle;
insert into auth.users (id) select t.id(k) from unnest(array['GO','GM','GH','GA']) k on conflict do nothing;
delete from public.user_roles where role = 'admin';
insert into public.user_roles values (t.id('GA'), 'admin') on conflict do nothing;
create temp table gp (k text primary key, v text); grant all on gp to anon, authenticated;

-- Khách
select t.login('guest');
select t.is('khách đọc được danh sách nhóm rỗng, không tạo/tham gia/đăng được',
  public.group_list() = '[]'::jsonb
  and t.code($$select public.group_create('{"name":"Thử","category":"nhau"}')$$) = '42501'
  and t.code($$select public.group_join(gen_random_uuid())$$) = '42501'
  and t.code('select * from private.groups') = '42501');

-- Tạo nhóm & giới hạn 2 nhóm/người thường
select t.login('GO');
select t.is('tên ngắn, chủ đề lạ, kiểu vào lạ bị từ chối',
  t.code($$select public.group_create('{"name":"ab","category":"nhau"}')$$) = '22023'
  and t.code($$select public.group_create('{"name":"Hội vui","category":"la"}')$$) = '22023'
  and t.code($$select public.group_create('{"name":"Hội vui","category":"nhau","join_mode":"la"}')$$) = '22023');
insert into gp select 'g1', (public.group_create('{"name":"Nhậu Taipa cuối tuần","category":"nhau","area":"taipa","description":"Rủ nhau ăn đêm","join_mode":"open"}') ->> 'id');
insert into gp select 'g2', (public.group_create('{"name":"Đón bạn mới","category":"ban-be","area":"peninsula","description":"Nhóm duyệt vào","join_mode":"approval"}') ->> 'id');
select t.is('người thường tạo đến nhóm thứ 3 thì bị chặn CB044',
  t.code($$select public.group_create('{"name":"Nhóm thứ 3","category":"khac"}')$$) = 'CB044');
select t.is('trưởng nhóm không tự rời nhóm được',
  t.code(format('select public.group_leave(%L)', (select v from gp where k = 'g1'))) = '22023');

-- Admin tạo nhóm không bị trần 2 nhóm
select t.login('GA');
select t.is('quản trị viên tạo được 3 nhóm',
  (select (public.group_create('{"name":"Admin nhóm 1","category":"lam-viec"}') ->> 'id') is not null
    and (public.group_create('{"name":"Admin nhóm 2","category":"o-ghep"}') ->> 'id') is not null
    and (public.group_create('{"name":"Admin nhóm 3","category":"di-choi"}') ->> 'id') is not null));

-- Nhóm approval khóa nội dung với khách và người chưa được duyệt
select t.login('guest');
select t.is('khách xem nhóm duyệt vào thì bị khóa nội dung',
  (select (d ->> 'locked')::boolean and d -> 'posts' = '[]'::jsonb and d -> 'meetups' = '[]'::jsonb and d -> 'pins' = '[]'::jsonb
    from public.group_detail((select v::uuid from gp where k = 'g2')) d));

-- Tham gia nhóm mở, đăng/ghim bài, tạo kèo có trần người, chia sẻ ghim
select t.login('GM');
select t.is('GM chưa vào nhóm mở thì chưa đăng được bài',
  t.code(format('select public.group_post_add(%L, %L)', (select v from gp where k = 'g1'), 'Chào cả nhà')) = '42501');
select t.is('GM vào nhóm mở thành active ngay',
  public.group_join((select v::uuid from gp where k = 'g1')) = 'active');
insert into gp select 'post1', (public.group_post_add((select v::uuid from gp where k = 'g1'), 'Tối thứ 7 ai rảnh đi ăn ốc không?') ->> 'id');
select t.is('GM không tự ghim bài được',
  t.code(format('select public.group_post_pin(%L, true)', (select v from gp where k = 'post1'))) = '42501');
insert into gp select 'm1', (public.group_meetup_create((select v::uuid from gp where k = 'g1'),
  jsonb_build_object('title', 'Lai rai tối thứ 7', 'note', 'Mỗi người góp chung', 'starts_at', now() + interval '2 days', 'max_people', 2, 'place_name', 'Quán ốc Taipa', 'lat', 22.1545, 'lng', 113.5562)) ->> 'id');
insert into gp select 'pin1', (public.group_pin_share((select v::uuid from gp where k = 'g1'),
  jsonb_build_object('title', 'Quán ốc rẻ', 'kind', 'quan-quen', 'note', 'Gửi xe ở ngõ bên', 'lat', 22.1545, 'lng', 113.5562)) ->> 'id');
select t.is('GM thấy kèo (going_count=1) và ghim chia sẻ trong chi tiết nhóm',
  (select jsonb_array_length(d -> 'posts') = 1 and jsonb_array_length(d -> 'meetups') = 1
    and (d -> 'meetups' -> 0 ->> 'going_count')::int = 1
    and jsonb_array_length(d -> 'pins') = 1 from public.group_detail((select v::uuid from gp where k = 'g1')) d));

-- Trưởng nhóm ghim bài, tham gia kèo (đủ 2/2 người), người thứ 3 bị chặn CB045
select t.login('GO');
select t.is('trưởng nhóm ghim bài thành công',
  public.group_post_pin((select v::uuid from gp where k = 'post1'), true) = true);
select t.is('GO tham gia kèo thành công (2/2)',
  (public.group_meetup_rsvp((select v::uuid from gp where k = 'm1'), true) ->> 'going_count')::int = 2);
select t.login('GH');
select public.group_join((select v::uuid from gp where k = 'g1'));
select t.is('người thứ 3 tham gia kèo đầy 2/2 bị chặn CB045',
  t.code(format('select public.group_meetup_rsvp(%L, true)', (select v from gp where k = 'm1'))) = 'CB045');

-- Nhóm duyệt vào: GH xin vào -> chờ duyệt -> GO duyệt -> GH đăng bài được -> GO cấm
select t.is('GH xin vào nhóm approval thì thành pending và vẫn bị khóa',
  public.group_join((select v::uuid from gp where k = 'g2')) = 'pending'
  and (select (d ->> 'locked')::boolean from public.group_detail((select v::uuid from gp where k = 'g2')) d));
select t.login('GO');
select t.is('trưởng nhóm thấy người chờ duyệt và duyệt thành công',
  (select jsonb_array_length(d -> 'members_pending') = 1 from public.group_detail((select v::uuid from gp where k = 'g2')) d)
  and public.group_decide_member((select v::uuid from gp where k = 'g2'), t.id('GH'), 'approve') = 'active');
select t.login('GH');
select t.is('đã duyệt thì GH mở khóa và đăng bài được',
  (select not (d ->> 'locked')::boolean from public.group_detail((select v::uuid from gp where k = 'g2')) d)
  and (public.group_post_add((select v::uuid from gp where k = 'g2'), 'Mình mới sang Macao, nhờ anh chị giúp đỡ!') ->> 'id') is not null);
select t.login('GO');
select t.is('GO cấm GH thì GH không vào lại được',
  public.group_decide_member((select v::uuid from gp where k = 'g2'), t.id('GH'), 'ban') = 'banned');
select t.login('GH');
select t.is('người bị cấm không vào lại được',
  t.code(format('select public.group_join(%L)', (select v from gp where k = 'g2'))) = '42501');

-- Báo cáo, xóa ghim/kèo/bài, rời nhóm và admin ẩn nhóm
select t.login('GM');
select t.is('gửi báo cáo được và tìm lọc group_list theo khu vực/chủ đề',
  public.group_report('group_post', (select v::uuid from gp where k = 'post1'), 'spam', 'Quảng cáo') is not null
  and (select jsonb_array_length(public.group_list('nhau', 'taipa', 'ốc', false)) = 0)
  and (select jsonb_array_length(public.group_list('nhau', 'taipa', 'taipa', true)) = 1));
select t.is('GM rút kèo, xóa ghim của mình và rời nhóm được',
  (public.group_meetup_rsvp((select v::uuid from gp where k = 'm1'), false) ->> 'going_count')::int = 1
  and public.group_pin_drop((select v::uuid from gp where k = 'pin1')) = true
  and public.group_meetup_cancel((select v::uuid from gp where k = 'm1')) = true
  and public.group_post_drop((select v::uuid from gp where k = 'post1')) = true
  and public.group_leave((select v::uuid from gp where k = 'g1')) = true);
select t.is('tìm kiếm nhóm không dấu khớp tên có dấu',
  exists (select 1 from jsonb_array_elements(public.group_list(p_q => 'nhau')) item where item ->> 'name' = 'Nhậu Taipa cuối tuần'));
select t.is('người thường không gọi được admin_group_hide',
  t.code(format('select public.admin_group_hide(%L, true)', (select v from gp where k = 'g1'))) = '42501');
select t.login('GA');
select t.is('quản trị viên ẩn nhóm được, khách không còn thấy',
  public.admin_group_hide((select v::uuid from gp where k = 'g1'), true) = true);
select t.login('guest');
select t.is('nhóm bị ẩn thì khách không thấy chi tiết',
  public.group_detail((select v::uuid from gp where k = 'g1')) is null);

-- Quyền bảng và hàm
reset role;
select t.is('bảy bảng bật RLS và hàm ghi không mở cho khách',
  (select count(*) = 7 and bool_and(relrowsecurity) from pg_class where oid in (
    'private.groups'::regclass, 'private.group_members'::regclass, 'private.group_posts'::regclass,
    'private.group_meetups'::regclass, 'private.group_meetup_rsvps'::regclass,
    'private.group_pins'::regclass, 'private.group_reports'::regclass))
  and not has_function_privilege('anon', 'public.group_create(jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.group_join(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.admin_group_hide(uuid, boolean)', 'execute'));

delete from auth.users where id in (t.id('GO'), t.id('GM'), t.id('GH'), t.id('GA'));
delete from private.throttle;
select case when ok then 'đạt ' else 'LỖI: ' end || name from t.log where not ok;
select count(*) filter (where ok) || ' đạt, ' || count(*) filter (where not ok) || ' lỗi' from t.log;
