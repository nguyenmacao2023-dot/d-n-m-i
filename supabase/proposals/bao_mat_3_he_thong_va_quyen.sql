-- Bảo mật toàn diện (Phần 3/3): Video TOCTOU, AI/Sen/Voice/Lương/Lừa đảo, Bí mật fail-closed, Thiết bị push, Dọn dẹp, Phân quyền, rls_auto_enable.
-- Ghi chú: không bọc BEGIN/COMMIT ở ngoài để dùng trực tiếp với Supabase apply_migration.

-- =========================================================================
-- 1. F-09, M-19: Video quota & sweep lock
-- =========================================================================
alter table public.videos add column if not exists deleting_at timestamptz;

drop function if exists public.video_reserve(uuid, text, integer, integer, text);
create function public.video_reserve(
  p_owner uuid,
  p_mime text,
  p_size integer,
  p_seconds integer,
  p_store text default 'sb'::text
)
returns table(id uuid, key text, old_key text)
language plpgsql
security definer
set search_path to ''
as $$
#variable_conflict use_column
declare
  v_id uuid := gen_random_uuid();
  v_ext text;
  v_key text;
  v_old_id uuid;
  v_old_key text;
  v_need bigint;
  v_hits int;
begin
  if p_owner is null or p_mime is null or p_mime not in ('video/mp4', 'video/webm', 'video/quicktime')
    or p_size is null or p_size not between 1 and 20971520 or p_seconds is null or p_seconds not between 1 and 60
    or p_store is null or p_store not in ('sb', 'r2')
  then
    raise exception 'Video không hợp lệ' using errcode = '22023';
  end if;
  v_ext := case p_mime when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' else '.mov' end;
  v_need := case when p_store = 'r2' then p_size::bigint else 20971520::bigint end;

  perform pg_advisory_xact_lock(hashtextextended('video:reserve', 0));

  select w.id, w.key into v_old_id, v_old_key
  from public.videos w
  where w.owner_id = p_owner and not w.ready and w.deleting_at is null
    and w.listing_id is null and w.post_id is null
    and w.store = p_store and w.mime = p_mime and w.size = p_size and w.seconds = p_seconds
  order by w.created_at desc
  limit 1
  for update;

  if found then
    v_key := gen_random_uuid() || v_ext;
    update public.videos set key = v_key, created_at = now() where id = v_old_id;
    return query select v_old_id, v_key, v_old_key;
    return;
  end if;

  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size::bigint else 20971520::bigint end), 0) from public.videos v where v.store = p_store)
    + v_need > (case p_store when 'r2' then 9663676416::bigint else 629145600::bigint end)
  then
    raise exception 'Kho video đã đầy' using errcode = 'VD001';
  end if;

  if (select count(*) from public.videos v where v.owner_id = p_owner and v.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Gửi quá nhiều' using errcode = 'PT429';
  end if;

  if (select coalesce(sum(case when v.ready or v.store = 'r2' then v.size::bigint else 20971520::bigint end), 0) from public.videos v where v.owner_id = p_owner and v.store = p_store)
    + v_need > (case p_store when 'r2' then 209715200::bigint else 104857600::bigint end)
  then
    raise exception 'Hết chỗ video của bạn' using errcode = 'VD002';
  end if;

  insert into private.throttle as x (key, hits, resets_at) values ('video-day:' || p_owner, 1, now() + interval '1 day')
    on conflict (key) do update
      set hits = case when x.resets_at <= now() then 1 else x.hits + 1 end,
          resets_at = case when x.resets_at <= now() then excluded.resets_at else x.resets_at end
    returning hits into v_hits;
  if v_hits > 20 then raise exception 'Gửi quá nhiều' using errcode = 'PT429'; end if;

  v_key := v_id || v_ext;
  insert into public.videos (id, owner_id, key, mime, size, seconds, store) values (v_id, p_owner, v_key, p_mime, p_size, p_seconds, p_store);
  return query select v_id, v_key, null::text;
end $$;

revoke all on function public.video_reserve(uuid, text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.video_reserve(uuid, text, integer, integer, text) to service_role;

drop function if exists public.video_ready(uuid, uuid);
create function public.video_ready(p_video uuid, p_owner uuid, p_key text default null::text)
returns boolean
language sql
security definer
set search_path to ''
as $$
  with upd as (
    update public.videos
    set ready = true
    where id = p_video
      and owner_id = p_owner
      and not ready
      and deleting_at is null
      and (p_key is null or key = p_key)
    returning true as ok
  )
  select coalesce((select ok from upd limit 1), false);
$$;

revoke all on function public.video_ready(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.video_ready(uuid, uuid, text) to service_role;

drop function if exists public.video_sweep(integer);
create function public.video_sweep(p_limit integer)
returns table(id uuid, key text, store text)
language plpgsql
volatile
security definer
set search_path to ''
as $$
begin
  return query
    with picked as (
      select v.id
      from public.videos v
      where v.listing_id is null
        and v.post_id is null
        and v.created_at < now() - interval '3 hours'
        and (v.deleting_at is null or v.deleting_at < now() - interval '15 minutes')
      order by v.created_at
      limit least(greatest(coalesce(p_limit, 20), 1), 100)
      for update skip locked
    )
    update public.videos v
      set deleting_at = now()
      from picked p
      where v.id = p.id
    returning v.id, v.key, v.store;
end $$;

revoke all on function public.video_sweep(integer) from public, anon, authenticated;
grant execute on function public.video_sweep(integer) to service_role;

create or replace function public.video_attach(p_video uuid, p_listing uuid, p_post uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform 1 from public.videos v
    where v.id = p_video and v.owner_id = auth.uid() and v.ready
      and v.deleting_at is null
      and v.listing_id is null and v.post_id is null
    for update;
  if not found then raise exception 'Không dùng được video này' using errcode = '42501'; end if;
  perform public.video_detach(p_listing, p_post);
  update public.videos set listing_id = p_listing, post_id = p_post where id = p_video;
end $$;

-- =========================================================================
-- 2. F-12, M-18: Sen, Voice, Lương nghề, Lừa đảo, Đăng nhanh, Văn phòng
-- =========================================================================
create or replace function public.use_sen()
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('sen-min', 10, 60);
  perform private.count_action('sen', 100, 86400);
  if not public.account_throttle('sen:all', 1500, 86400) then
    raise exception 'Sen đang quá tải hôm nay' using errcode = 'PT429';
  end if;
end $$;

create or replace function public.use_voice(p_chars integer)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_day date := (now() at time zone 'Asia/Macau')::date;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if p_chars is null or p_chars not between 1 and 300 then raise exception 'Câu không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('voice-min', 10, 60);
  perform pg_advisory_xact_lock(hashtextextended('voice_use', 0));
  if (select coalesce(sum(chars), 0) from private.voice_use where day = v_day) + p_chars > 4000
    or (select coalesce(sum(chars), 0) from private.voice_use where day = v_day and user_id = v_me) + p_chars > 500
  then raise exception 'Hết lượt đọc hôm nay' using errcode = 'PT429'; end if;
  insert into private.voice_use as u (day, user_id, chars) values (v_day, v_me, p_chars)
    on conflict (day, user_id) do update set chars = u.chars + excluded.chars;
  delete from private.voice_use where day < v_day - 31;
end $$;

create or replace function public.luong_xoa(p_job text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('luong-xoa', 5, 86400);
  delete from private.luong_nghe where user_id = v_me and job = p_job;
  if not found then raise exception 'Không còn bản báo này' using errcode = 'P0002'; end if;
end $$;

create or replace function public.luong_xem(p_job text, p_area text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_ip text; v_n int; v_total int; v_area text := p_area; v record;
begin
  if p_job is null or p_job not in ('phuc-vu', 'bep', 'don-phong', 'giup-viec', 'bao-ve', 'xay-dung', 'ban-hang', 'lam-dep', 'khac')
    or p_area not in ('peninsula', 'taipa', 'cotai', 'coloane')
  then raise exception 'Nghề hoặc khu vực không hợp lệ' using errcode = '22023'; end if;
  if v_me is not null then perform private.count_action('luong-xem', 120, 3600);
  else
    v_ip := coalesce(
      nullif(trim(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'), ''),
      nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''),
      '?'
    );
    if not public.account_throttle('luong-xem:' || md5(v_ip), 60, 3600) then raise exception 'Hỏi quá nhiều lượt' using errcode = 'PT429'; end if;
  end if;
  if v_area is not null then
    select
      count(*) filter (where l.area = v_area)::int,
      count(*)::int
    into v_n, v_total
    from private.luong_nghe l join auth.users u on u.id = l.user_id
    where l.job = p_job and not coalesce(u.created_at > now() - interval '24 hours', false);
    -- Che phần bù: nếu phần còn lại ngoài khu vực đó chỉ có 1..4 người thì cũng lùi về cả Macao.
    if v_n < 5 or (v_total - v_n > 0 and v_total - v_n < 5) then v_area := null; end if;
  end if;
  with r as (
    select l.pay, l.meals, l.housing, l.overtime, l.fee from private.luong_nghe l join auth.users u on u.id = l.user_id
    where l.job = p_job and (v_area is null or l.area = v_area) and not coalesce(u.created_at > now() - interval '24 hours', false)),
  n as (select count(*)::int as n, count(fee)::int as fees from r),
  p as (select pay, row_number() over (order by pay) as rn from r),
  f as (select fee, row_number() over (order by fee) as rn from r where fee is not null)
  select n.n, n.fees,
    (select percentile_cont(0.25) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as low,
    (select percentile_cont(0.5) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as mid,
    (select percentile_cont(0.75) within group (order by p.pay) from p where p.rn > n.n / 20 and p.rn <= n.n - n.n / 20) as high,
    (select percentile_cont(0.25) within group (order by f.fee) from f where f.rn > n.fees / 20 and f.rn <= n.fees - n.fees / 20) as fee_low,
    (select percentile_cont(0.75) within group (order by f.fee) from f where f.rn > n.fees / 20 and f.rn <= n.fees - n.fees / 20) as fee_high,
    (select count(*) filter (where meals) from r) as meals,
    (select count(*) filter (where housing) from r) as housing,
    (select count(*) filter (where overtime) from r) as overtime
  into v from n;
  if v.n < 5 then return jsonb_build_object('enough', false, 'job', p_job, 'need', 5 - v.n); end if;
  return jsonb_build_object(
    'enough', true, 'job', p_job, 'area', v_area, 'fallback', p_area is not null and v_area is null, 'count', v.n,
    'low', (round(v.low::numeric / 100) * 100)::int, 'mid', (round(v.mid::numeric / 100) * 100)::int, 'high', (round(v.high::numeric / 100) * 100)::int,
    'meals', case when v.n >= 10 then (round(v.meals * 10.0 / v.n) * 10)::int end,
    'housing', case when v.n >= 10 then (round(v.housing * 10.0 / v.n) * 10)::int end,
    'overtime', case when v.n >= 10 then (round(v.overtime * 10.0 / v.n) * 10)::int end,
    'fee', case when v.fees >= 5 then jsonb_build_object('low', (round(v.fee_low::numeric / 100) * 100)::int, 'high', (round(v.fee_high::numeric / 100) * 100)::int, 'count', v.fees) end,
    'mine', (select l.pay from private.luong_nghe l where l.user_id = v_me and l.job = p_job)
  );
end $$;

create or replace function public.scam_check(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_hash text := private.scam_hash(private.scam_phone(p_phone)); v_count int; v_kinds jsonb; v_ip text;
begin
  if v_me is not null then perform private.count_action('scam-check', 30, 3600);
  else
    v_ip := coalesce(
      nullif(trim(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'), ''),
      nullif(trim(regexp_replace(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', '^.*,', '')), ''),
      '?'
    );
    if not public.account_throttle('scam-check:' || md5(v_ip), 10, 3600) then raise exception 'Tra quá nhiều lượt' using errcode = 'PT429'; end if;
  end if;
  select count(distinct r.user_id) into v_count from private.scam_reports r where r.phone_hash = v_hash and r.status = 'approved' and r.created_at > now() - interval '90 days';
  if v_count >= 3 then
    select coalesce(jsonb_agg(k.kind order by k.n desc, k.kind), '[]') into v_kinds
    from (select r.kind, count(*) as n from private.scam_reports r where r.phone_hash = v_hash and r.status = 'approved' and r.created_at > now() - interval '90 days' group by r.kind) k;
  else v_count := 0; v_kinds := '[]';
  end if;
  return jsonb_build_object('count', v_count, 'kinds', v_kinds, 'days', 90,
    'mine', v_me is not null and exists (select 1 from private.scam_reports r where r.phone_hash = v_hash and r.user_id = v_me));
end $$;

create or replace function public.scam_dispute(p_phone text, p_note text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_phone text; v_note text := btrim(coalesce(p_note, ''));
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  v_phone := private.scam_phone(p_phone);
  if char_length(v_note) not between 10 and 500 then raise exception 'Lời nhắn không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('scam-dispute', 3, 86400);
  insert into private.scam_disputes (phone_hash, phone_hint, user_id, note)
    values (private.scam_hash(v_phone), private.scam_hint(v_phone), v_me, v_note)
    on conflict (phone_hash, user_id) do update
      set note = excluded.note, status = 'open', created_at = now()
      where private.scam_disputes.status <> 'open';
end $$;

create or replace function public.split_quick_post(p_id uuid, p_parts jsonb)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare q public.quick_posts; part jsonb; n integer := 0; v_shots text[]; v_owner_is_admin boolean;
begin
  if not (private.is_admin() or coalesce(current_setting('role', true), '') = 'service_role') then
    raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501';
  end if;
  if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_array_length(p_parts) not between 2 and 10 then
    raise exception 'Số bài không hợp lệ' using errcode = '22P02';
  end if;
  perform pg_advisory_xact_lock(hashtext('quick_posts'));
  select * into q from public.quick_posts where id = p_id for update;
  if not found then return 0; end if;
  if (select count(*) from public.quick_posts) - 1 + jsonb_array_length(p_parts) > 100 then return 0; end if;
  v_owner_is_admin := q.user_id is not null and exists (select 1 from public.user_roles r where r.user_id = q.user_id and r.role = 'admin');
  if not v_owner_is_admin and q.user_id is not null
    and (select count(*) from public.quick_posts where user_id = q.user_id) - 1 + jsonb_array_length(p_parts) > 20
  then
    return 0;
  end if;
  for part in select value from jsonb_array_elements(p_parts) loop
    v_shots := array(select q.shots[i::integer + 1] from jsonb_array_elements_text(part->'shots') i);
    insert into public.quick_posts (body, phone, images, shots, seller, source, draft, created_at, user_id, ai_tried_at, place, answers)
    values (
      case when part ? 'body' then left(part->>'body', 3000) when n = 0 then q.body else '' end,
      case when n = 0 or part ? 'body' then q.phone else '' end,
      case when n = 0 then q.images else '{}' end,
      v_shots,
      case when n = 0 then q.seller else '' end,
      case when n = 0 then q.source else '' end,
      part->'draft',
      q.created_at + n * interval '1 millisecond',
      q.user_id, q.ai_tried_at,
      case when n = 0 or part ? 'body' then q.place end,
      q.answers
    );
    n := n + 1;
  end loop;
  delete from public.quick_posts where id = p_id;
  return n;
end $$;

create or replace function public.admin_office()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v jsonb; v_more jsonb;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  v := private.office_base();
  v_more := private.office_more();
  return v || v_more || jsonb_build_object(
    'wait', (v->>'wait')::int + coalesce((v_more->>'land')::int, 0),
    'brain', (v->>'brain')::int + coalesce((select sum(hits) from private.throttle where key in ('van-phong:press', 'van-phong:near') and resets_at > now()), 0)
  );
end $$;

-- =========================================================================
-- 3. F-13: Fail-closed secret checks
-- =========================================================================
create or replace function public.push_job(p_key text, p_kind text, p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v_secret text; v_user uuid; v_out jsonb;
begin
  select value into v_secret from private.app_secret where name = 'push_key';
  if coalesce(nullif(p_key, '') = nullif(v_secret, ''), false) is not true then return null; end if;
  if p_kind = 'message' then
    select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end,
        jsonb_build_object('type', 'message', 'name', a.display_name, 'text', left(m.body, 160), 'ref', c.id,
          'kind', case when m.image_path is not null then 'image' when m.place is not null then 'place' else m.media_kind end,
          'request', exists (select 1 from private.chat_pairs p where p.low = least(c.buyer_id, c.seller_id) and p.high = greatest(c.buyer_id, c.seller_id) and p.status = 'pending' and p.requester_id = m.sender_id),
          'quiet', exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at))
      into v_user, v_out
      from public.messages m
      join public.conversations c on c.id = m.conversation_id
      left join public.profiles a on a.id = m.sender_id
      where m.id = p_id and m.read_at is null;
  elsif p_kind = 'notification' then
    select n.recipient_id,
        jsonb_build_object('type', n.type, 'name', case when n.type::text = 'listing_new' then coalesce(s.name, a.display_name) else a.display_name end,
          'text', left(case when n.type::text like 'listing_%' then l.title else k.content end, 160),
          'ref', n.id, 'actor', n.actor_id, 'post', p.id, 'listing', p.listing_id)
      into v_user, v_out
      from public.notifications n
      left join public.profiles a on a.id = n.actor_id
      left join public.posts p on p.id = n.post_id
      left join public.listings l on l.id = p.listing_id
      left join public.stores s on s.id = l.store_id
      left join public.post_comments k on k.id = n.comment_id
      where n.id = p_id and n.read_at is null;
  elsif p_kind = 'call' then
    select k.callee_id, jsonb_build_object('type', 'call', 'name', a.display_name, 'ref', k.conversation_id)
      into v_user, v_out
      from private.calls k
      left join public.profiles a on a.id = k.caller_id
      where k.id = p_id and k.status = 'ringing' and k.created_at > now() - interval '40 seconds';
  elsif p_kind = 'quick' then
    select p_id, jsonb_build_object('type', 'quick_waiting', 'name', count(*)::text, 'quiet', count(*) filter (where q.created_at > now() - interval '5 minutes') > 1)
      into v_user, v_out from public.quick_posts q
      where exists (select 1 from public.user_roles r where r.user_id = p_id and r.role = 'admin') having count(*) > 0;
  elsif p_kind = 'quick_ask' then
    select q.user_id, jsonb_build_object('type', 'quick_ask', 'text', left(q.draft->>'title', 120), 'ref', q.id)
      into v_user, v_out from public.quick_posts q where q.id = p_id and coalesce(q.draft->>'ask_message', '') <> '';
  elsif p_kind in ('office_day', 'office_down', 'office_guard', 'office_land') then
    if exists (select 1 from public.user_roles r where r.user_id = p_id and r.role = 'admin') then
      v_user := p_id;
      v_out := jsonb_build_object('type', p_kind, 'n', private.office_counts(), 'note', case when p_kind = 'office_day' then (select o.note from private.office_notes o where o.day = (now() at time zone 'Asia/Macau')::date) end);
    end if;
  elsif p_kind in ('group_join_request', 'group_approved', 'group_meetup_soon') then
    select e.recipient_id, jsonb_build_object('type', e.kind, 'name', e.actor_name, 'text', left(e.text, 160), 'ref', e.group_id)
      into v_user, v_out from private.group_push_events e where e.id = p_id and e.kind = p_kind and e.created_at > now() - interval '1 day';
  elsif p_kind in ('paper_due_soon', 'rate_target_hit') then
    select e.recipient_id, jsonb_build_object('type', e.kind, 'name', e.actor_name, 'text', left(e.text, 160), 'ref', e.ref_id)
      into v_user, v_out from private.personal_push_events e where e.id = p_id and e.kind = p_kind and e.created_at > now() - interval '1 day';
  elsif p_kind = 'test' then
    v_user := p_id;
    v_out := jsonb_build_object('type', 'test');
  end if;
  return coalesce(v_out, '{}') || jsonb_build_object('devices', coalesce((
    select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'lang', d.lang))
    from private.push_devices d where d.user_id = v_user
  ), '[]'));
end $$;

create or replace function public.bell_job(p_key text, p_id uuid, p_all_day integer default 300)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_secret text; m public.messages; v_to uuid;
begin
  select value into v_secret from private.app_secret where name = 'bell_key';
  if coalesce(nullif(p_key, '') = nullif(v_secret, ''), false) is not true then return null; end if;
  select * into m from public.messages where id = p_id and read_at is null;
  if m.id is null then return jsonb_build_object('state', 'read'); end if;
  select case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end into v_to from public.conversations c where c.id = m.conversation_id;
  if not exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then return jsonb_build_object('state', 'other'); end if;
  if exists (select 1 from public.messages y where y.conversation_id = m.conversation_id and y.sender_id = m.sender_id and y.id <> m.id and y.read_at is null and y.created_at between m.created_at - interval '1 minute' and m.created_at)
  then return jsonb_build_object('state', 'quiet'); end if;
  if not public.account_throttle('bell-ngay', least(greatest(p_all_day, 1), 5000), 86400) then return jsonb_build_object('state', 'limit'); end if;
  return jsonb_build_object('state', 'ring', 'ref', m.conversation_id, 'text', left(m.body, 600),
    'name', (select left(p.display_name, 60) from public.profiles p where p.id = m.sender_id),
    'kind', case when m.image_path is not null then 'image' when m.media_kind is not null then m.media_kind when m.place is not null then 'place' else 'text' end);
end $$;

create or replace function public.bot_job(p_key text, p_id uuid, p_max integer default 6, p_all_day integer default 500)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_secret text; m public.messages; c public.conversations; v_to uuid; v_turns int; v_told boolean;
begin
  select value into v_secret from private.app_secret where name = 'bell_key';
  if coalesce(nullif(p_key, '') = nullif(v_secret, ''), false) is not true then return null; end if;
  select * into m from public.messages where id = p_id;
  select * into c from public.conversations where id = m.conversation_id;
  if m.id is null or c.listing_id is not null or btrim(m.body) = '' or num_nonnulls(m.image_path, m.media_path, m.place) > 0 then return jsonb_build_object('state', 'off'); end if;
  v_to := case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end;
  if not exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin')
    or exists (select 1 from public.user_roles r where r.user_id = m.sender_id and r.role = 'admin') then return jsonb_build_object('state', 'off'); end if;
  if exists (select 1 from public.messages y where y.conversation_id = c.id and y.created_at > m.created_at) then return jsonb_build_object('state', 'old'); end if;
  if exists (select 1 from public.messages y where y.conversation_id = c.id and y.sender_id = v_to and y.created_at > now() - interval '24 hours'
    and not exists (select 1 from private.bot_said s where s.message_id = y.id)) then return jsonb_build_object('state', 'human'); end if;
  select b.turns, b.told into v_turns, v_told from private.bot_talk b where b.conversation_id = c.id;
  if coalesce(v_turns, 0) >= least(greatest(p_max, 1), 20) then return jsonb_build_object('state', 'full'); end if;
  if not public.account_throttle('bot-ngay', least(greatest(p_all_day, 1), 5000), 86400) then return jsonb_build_object('state', 'limit'); end if;
  return jsonb_build_object('state', 'talk', 'ref', c.id, 'turns', coalesce(v_turns, 0), 'told', coalesce(v_told, false),
    'name', (select left(p.display_name, 60) from public.profiles p where p.id = m.sender_id),
    'lines', (select jsonb_agg(jsonb_build_object('who', case when x.sender_id = v_to then 'b' else 'k' end, 'text', left(x.body, 500)) order by x.created_at)
      from (select y.sender_id, y.body, y.created_at from public.messages y where y.conversation_id = c.id and btrim(y.body) <> '' order by y.created_at desc limit 12) x));
end $$;

create or replace function public.bot_say(p_key text, p_id uuid, p_body text, p_told boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare v_secret text; m public.messages; c public.conversations; v_to uuid; v_new uuid; v_old boolean; v_sub text := current_setting('request.jwt.claim.sub', true); v_all text := current_setting('request.jwt.claims', true);
begin
  select value into v_secret from private.app_secret where name = 'bell_key';
  if coalesce(nullif(p_key, '') = nullif(v_secret, ''), false) is not true then return null; end if;
  if btrim(coalesce(p_body, '')) = '' or length(p_body) > 1200 then return jsonb_build_object('state', 'off'); end if;
  select * into m from public.messages where id = p_id;
  select * into c from public.conversations where id = m.conversation_id;
  if m.id is null or c.listing_id is not null then return jsonb_build_object('state', 'off'); end if;
  v_to := case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end;
  if not exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then return jsonb_build_object('state', 'off'); end if;
  perform pg_advisory_xact_lock(hashtextextended('bot:' || c.id::text, 0));
  if exists (select 1 from public.messages y where y.conversation_id = c.id and y.created_at > m.created_at) then return jsonb_build_object('state', 'old'); end if;
  perform set_config('request.jwt.claim.sub', v_to::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_to, 'role', 'authenticated')::text, true);
  select s.id into v_new from public.send_message(c.id, btrim(p_body), gen_random_uuid()) s;
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_all, ''), true);
  insert into private.bot_said values (v_new);
  select b.told into v_old from private.bot_talk b where b.conversation_id = c.id;
  insert into private.bot_talk as b (conversation_id, turns, told) values (c.id, 1, coalesce(p_told, false))
    on conflict (conversation_id) do update set turns = b.turns + 1, told = b.told or excluded.told, updated_at = now();
  return jsonb_build_object('state', 'said', 'first', coalesce(p_told, false) and not coalesce(v_old, false));
end $$;

create or replace function public.login_handle(p_username text)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v_email text; v_secret text;
begin
  select u.email into v_email
  from private.accounts a
  join auth.users u on u.id = a.user_id
  where a.username = lower(btrim(coalesce(p_username, '')))
    and u.email like '%@account.invalid';
  if v_email is not null then return v_email; end if;
  select nullif(value, '') into v_secret from private.app_secret where name = 'handle';
  if v_secret is null then raise exception 'Thiếu cấu hình bảo mật' using errcode = '55000'; end if;
  return 'u' || left(encode(sha256(convert_to(v_secret || lower(btrim(coalesce(p_username, ''))), 'UTF8')), 'hex'), 32) || '@account.invalid';
end $$;

create or replace function private.scam_hash(p_phone text)
returns text
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v_secret text;
begin
  select nullif(value, '') into v_secret from private.app_secret where name = 'scam_salt';
  if v_secret is null then raise exception 'Thiếu cấu hình bảo mật' using errcode = '55000'; end if;
  return encode(sha256(convert_to(v_secret || coalesce(p_phone, ''), 'UTF8')), 'hex');
end $$;

-- =========================================================================
-- 4. M-01, M-19: Push devices, Throttle, Housekeeping, Last admin
-- =========================================================================
alter table private.push_devices drop constraint if exists push_endpoint_known;
alter table private.push_devices
  add constraint push_endpoint_known
  check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.services\.mozilla\.com)/[^\s]+$'
  );

create or replace function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare v_me uuid := auth.uid(); v_cur private.push_devices;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  perform private.count_action('push-dev', 30, 3600);
  select * into v_cur from private.push_devices where endpoint = p_endpoint for update;
  if found and v_cur.user_id <> v_me and (v_cur.p256dh <> p_p256dh or v_cur.auth <> p_auth) then
    raise exception 'Không thể ghi đè thiết bị của tài khoản khác' using errcode = '42501';
  end if;
  insert into private.push_devices as d (endpoint, user_id, p256dh, auth, lang, saved_at)
    values (p_endpoint, v_me, p_p256dh, p_auth, p_lang, now())
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, saved_at = now();
  delete from private.push_devices
    where endpoint in (
      select x.endpoint from private.push_devices x
      where x.user_id = v_me
      order by x.saved_at desc, x.endpoint = p_endpoint desc
      offset 10
    );
end $$;

create index if not exists throttle_resets_at_idx on private.throttle (resets_at);

create or replace function public.account_throttle(p_key text, p_max integer, p_seconds integer)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare v_hits int;
begin
  insert into private.throttle as x (key, hits, resets_at)
    values (p_key, 1, now() + make_interval(secs => p_seconds))
    on conflict (key) do update
      set hits = case when x.resets_at <= now() then 1 else x.hits + 1 end,
          resets_at = case when x.resets_at <= now() then excluded.resets_at else x.resets_at end
    returning hits into v_hits;
  return v_hits <= p_max;
end $$;

create or replace function private.db_housekeeping()
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  delete from private.throttle where resets_at < now() - interval '1 day';
  delete from private.calls where status = 'ended' and created_at < now() - interval '90 days';
  delete from private.press_log where at < now() - interval '30 days';
  delete from public.public_translations where created_at < now() - interval '90 days';
  delete from public.notifications where read_at is not null and read_at < now() - interval '90 days';
  delete from private.push_devices where saved_at < now() - interval '180 days';
  delete from private.anon_authors where deleted_at is not null and deleted_at < now() - interval '90 days';
  delete from private.store_hits where day < (now() at time zone 'Asia/Macau')::date - 90;
  if to_regclass('cron.job_run_details') is not null then
    delete from cron.job_run_details where end_time < now() - interval '7 days';
  end if;
end $$;

create or replace function private.keep_last_admin()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if old.role = 'admin'::public.app_role and (tg_op = 'DELETE' or new.role <> 'admin'::public.app_role) then
    perform pg_advisory_xact_lock(hashtextextended('last_admin', 0));
    if (select count(*) from public.user_roles where role = 'admin'::public.app_role) <= 1 then
      raise exception 'Không thể xóa quản trị viên cuối cùng' using errcode = 'CB099';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists b_keep_last_admin on public.user_roles;
create trigger b_keep_last_admin
  before delete or update on public.user_roles
  for each row execute function private.keep_last_admin();

-- =========================================================================
-- 5. M-19: Chống dò đường dẫn qua helper Storage + thu hồi quyền dư thừa
-- =========================================================================
create or replace function private.chat_image_sent(p_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(split_part(coalesce(p_name, ''), '/', 1) = auth.uid()::text or private.is_admin(), false)
    and exists (select 1 from public.messages where image_path = p_name or media_path = p_name);
$$;

create or replace function private.is_photo_locked(p_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(split_part(coalesce(p_name, ''), '/', 1) in (auth.uid()::text, '00000000-0000-4000-8000-00000000a0a0') or private.is_admin(), false)
    and exists (select 1 from public.places p where p.photo = p_name)
    and not exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = p_name);
$$;

create or replace function private.is_shot_locked(p_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(split_part(coalesce(p_name, ''), '/', 1) in (auth.uid()::text, '00000000-0000-4000-8000-00000000a0a0') or private.is_admin(), false)
    and exists (select 1 from public.place_shots s where s.path = p_name)
    and not exists (select 1 from storage.objects o where o.bucket_id = 'listing-images' and o.name = p_name);
$$;

create or replace function private.was_handed(p_listing uuid, p_path text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(
      private.is_admin()
      or split_part(coalesce(p_path, ''), '/', 1) = auth.uid()::text
      or exists (select 1 from public.listings l where l.id = p_listing and l.owner_id = auth.uid()),
      false
    )
    and exists (select 1 from private.handed_images where listing_id = p_listing and storage_path = p_path);
$$;

-- Thu hồi PUBLIC execute trên các hàm private.* đang mở quá rộng.
revoke all on function private.drop_anon_content() from public, anon, authenticated;
revoke all on function private.drop_anon_listing() from public, anon, authenticated;
revoke all on function private.guard_anon_listing() from public, anon, authenticated;
revoke all on function private.drop_shot_path() from public, anon, authenticated;
revoke all on function private.keep_last_admin() from public, anon, authenticated;
revoke all on function private.limit_blocks() from public, anon, authenticated;
revoke all on function private.limit_favorites() from public, anon, authenticated;
revoke all on function private.fold(text) from public;
grant execute on function private.fold(text) to anon, authenticated;
revoke all on function private.mine_anon(text, uuid) from public;
grant execute on function private.mine_anon(text, uuid) to anon, authenticated;

revoke all on function private.is_public_profile(uuid) from public;
grant execute on function private.is_public_profile(uuid) to anon, authenticated;
revoke all on function private.guest_sees_author(uuid) from public;
grant execute on function private.guest_sees_author(uuid) to anon, authenticated;

alter default privileges for role postgres in schema private
  revoke execute on functions from public, anon, authenticated;

-- Đồng bộ public.rls_auto_enable() lên Staging (đã có sẵn trên Production).
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
declare
  cmd record;
  tbl name;
begin
  for cmd in
    select *
    from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name is not null
      and cmd.schema_name in ('public')
      and cmd.schema_name not in ('pg_catalog', 'information_schema')
      and cmd.schema_name not like 'pg_toast%'
      and cmd.schema_name not like 'pg_temp%'
    then
      begin
        select c.relname into tbl from pg_catalog.pg_class c where c.oid = cmd.objid;
        execute format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        raise log 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      exception
        when others then
          raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      end;
    else
      raise log 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
    end if;
  end loop;
end;
$function$;

revoke all on function public.rls_auto_enable() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_event_trigger where evtname = 'ensure_rls') then
    create event trigger ensure_rls on ddl_command_end
      when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      execute function public.rls_auto_enable();
  end if;
exception
  when insufficient_privilege or duplicate_object then null;
end $$;
