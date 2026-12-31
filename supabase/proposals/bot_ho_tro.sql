-- Bot hỗ trợ: khách nhắn thẳng cho một quản trị viên (cuộc không gắn tin đăng) thì hàm bao-chu soạn câu trả lời bằng AI và gửi thay quản trị viên.
-- Cần chuong_telegram.sql chạy trước (dùng chung bell_key và trigger messages_bell). Hàm bao-chu phải là bản có bot; bản cũ thì hai hàm dưới không ai gọi.
-- Bot im khi: quản trị viên tự trả lời trong 24 giờ gần đây, cuộc đã đủ 6 câu của bot, tin không phải chữ, hoặc đã có tin mới hơn (chỉ đáp tin mới nhất).
-- Câu của bot đi qua send_message dưới tên quản trị viên, nên mọi luật của chat (chặn, giới hạn, chấp nhận yêu cầu, thông báo đẩy) giữ nguyên.
-- Hoàn tác: bot_ho_tro_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh. Tài liệu: docs/BOT-HO-TRO.md
begin;
create table private.bot_talk (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  turns int not null default 0,              -- số câu bot đã nói trong cuộc này
  told boolean not null default false,       -- đã báo số liên lạc của khách cho chủ chợ
  updated_at timestamptz not null default now()
);
create table private.bot_said (message_id uuid primary key references public.messages(id) on delete cascade); -- tin nào là bot nói, để phân biệt với quản trị viên tự gõ
alter table private.bot_talk enable row level security;
alter table private.bot_said enable row level security;
revoke all on private.bot_talk, private.bot_said from public, anon, authenticated;

-- Hỏi: có nên trả lời tin này không. Sai khóa: null. Không: {"state": off|old|human|full|limit}. Có: {"state":"talk", ref, turns, told, name, lines:[{who: k|b, text}]}.
create function public.bot_job(p_key text, p_id uuid, p_max int default 6, p_all_day int default 500) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.messages; c public.conversations; v_to uuid; v_turns int; v_told boolean;
begin
  if p_key is distinct from (select value from private.app_secret where name = 'bell_key') then return null; end if;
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

-- Nói: gửi câu trả lời dưới tên quản trị viên. p_told: lần này bot vừa có số liên lạc của khách. Trả {"state":"said", "first": true nếu đây là lần đầu có số}.
create function public.bot_say(p_key text, p_id uuid, p_body text, p_told boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.messages; c public.conversations; v_to uuid; v_new uuid; v_old boolean; v_sub text := current_setting('request.jwt.claim.sub', true); v_all text := current_setting('request.jwt.claims', true);
begin
  if p_key is distinct from (select value from private.app_secret where name = 'bell_key') then return null; end if;
  if btrim(coalesce(p_body, '')) = '' or length(p_body) > 1200 then return jsonb_build_object('state', 'off'); end if;
  select * into m from public.messages where id = p_id;
  select * into c from public.conversations where id = m.conversation_id;
  if m.id is null or c.listing_id is not null then return jsonb_build_object('state', 'off'); end if;
  v_to := case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end;
  if not exists (select 1 from public.user_roles r where r.user_id = v_to and r.role = 'admin') then return jsonb_build_object('state', 'off'); end if;
  perform pg_advisory_xact_lock(hashtextextended('bot:' || c.id::text, 0));
  -- Trong lúc AI nghĩ mà có tin mới (khách gõ thêm, hay chủ chợ đã vào trả lời) thì thôi, để lượt sau đáp.
  if exists (select 1 from public.messages y where y.conversation_id = c.id and y.created_at > m.created_at) then return jsonb_build_object('state', 'old'); end if;
  -- Mượn danh quản trị viên đúng trong lệnh này để đi qua send_message, rồi trả lại như cũ.
  perform set_config('request.jwt.claim.sub', v_to::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_to, 'role', 'authenticated')::text, true);
  select s.id into v_new from public.send_message(c.id, btrim(p_body), gen_random_uuid()) s;
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_all, ''), true);
  insert into private.bot_said values (v_new);
  select b.told into v_old from private.bot_talk b where b.conversation_id = c.id;
  insert into private.bot_talk as b (conversation_id, turns, told) values (c.id, 1, coalesce(p_told, false))
    on conflict (conversation_id) do update set turns = b.turns + 1, told = b.told or excluded.told, updated_at = now();
  return jsonb_build_object('state', 'said', 'first', coalesce(p_told, false) and not coalesce(v_old, false));
end $$;

revoke execute on function public.bot_job(text, uuid, int, int), public.bot_say(text, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.bot_job(text, uuid, int, int), public.bot_say(text, uuid, text, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
