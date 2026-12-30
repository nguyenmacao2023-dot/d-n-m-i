-- Sen trả lời tin nhắn gửi tới trang Facebook (Messenger). Hàm sen-messenger gọi các hàm ở đây bằng khóa máy chủ (service role); web và thành viên không gọi được.
-- KHÔNG lưu PSID: chỉ lưu mã băm có muối do hàm tính (64 chữ số hex). Mã tin nhắn (mid) cũng chỉ lưu dạng băm, để Facebook gửi lại thì không trả lời hai lần.
-- Nội dung trò chuyện: tối đa 6 câu gần nhất của mỗi người (đã che số điện thoại, số tài khoản), mỗi câu tự mất sau 24 giờ; người im 24 giờ thì xóa cả dòng.
-- Công tắc: bàn "messenger" trong private.cats (bật tắt ở #/van-phong), mặc định TẮT. Chạy sau doi_meo.sql. Hoàn tác: sen_messenger_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;
insert into private.cats (desk, is_on) values ('messenger', false);

create table private.messenger_chat (
  sender text primary key check (sender ~ '^[0-9a-f]{64}$'), -- mã băm của PSID, không phải PSID
  turns jsonb not null default '[]', -- [{role, content, at}], tối đa 6
  lang text check (lang in ('vi', 'zh', 'en', 'id')), -- tiếng người đó viết lần gần nhất, để câu soạn sẵn nói đúng tiếng
  human_until timestamptz, -- đã xin gặp người: Sen im tới giờ này
  told_at timestamptz, -- lần gần nhất báo "hết lượt", để không báo hoài
  day date, hits int not null default 0, -- số tin trong ngày (giờ Macao)
  seen_at timestamptz not null default now());
create index messenger_chat_seen on private.messenger_chat (seen_at);
create table private.messenger_seen (mid text primary key, at timestamptz not null default now()); -- md5 của mã tin nhắn đã nhận
create index messenger_seen_at on private.messenger_seen (at);
create table private.messenger_day (day date primary key, hits int not null default 0); -- tổng số lượt gọi AI mỗi ngày của cả trang
alter table private.messenger_chat enable row level security;
alter table private.messenger_seen enable row level security;
alter table private.messenger_day enable row level security;
revoke all on private.messenger_chat, private.messenger_seen, private.messenger_day from public, anon, authenticated;

-- Dọn: câu quá 24 giờ, người im quá 24 giờ, mã tin quá 48 giờ (Facebook có thể gửi lại trong khoảng 36 giờ), số đếm quá 7 ngày.
create function private.messenger_sweep() returns void
language sql security definer set search_path = '' as $$
  delete from private.messenger_chat where seen_at < now() - interval '24 hours' and (human_until is null or human_until < now());
  update private.messenger_chat set turns = coalesce((select jsonb_agg(x order by n) from jsonb_array_elements(turns) with ordinality e(x, n) where (x ->> 'at')::timestamptz > now() - interval '24 hours'), '[]')
    where turns <> '[]' and (turns -> 0 ->> 'at')::timestamptz <= now() - interval '24 hours';
  delete from private.messenger_seen where at < now() - interval '48 hours';
  delete from private.messenger_day where day < (now() at time zone 'Asia/Macau')::date - 7;
$$;

-- Một tin vừa tới. p_want: 'human' (xin gặp người) hoặc 'bot' (gọi Sen lại). Trả về state:
--   off (công tắc tắt) · dup (tin này đã nhận) · human_start (vừa xin gặp người) · human (đang chờ người, Sen im) · limit (người này hết lượt hôm nay) · busy (cả trang hết lượt hôm nay) · ok
-- first: lần đầu, hoặc quay lại sau 24 giờ hay sau khi gặp người, thì Sen phải tự giới thiệu là máy. tell: có nên báo "hết lượt" không (sáu giờ báo một lần).
create function public.messenger_take(p_sender text, p_mid text, p_lang text default null, p_want text default null, p_per_day int default 30, p_all_day int default 1500) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r private.messenger_chat; v_today date := (now() at time zone 'Asia/Macau')::date; v_first boolean; v_was_human boolean; v_state text := 'ok'; v_tell boolean := false; v_all int;
begin
  if p_sender is null or p_sender !~ '^[0-9a-f]{64}$' or coalesce(char_length(p_mid), 0) not between 1 and 400 or p_lang not in ('vi', 'zh', 'en', 'id') or p_want not in ('human', 'bot')
  then raise exception 'Tin không hợp lệ' using errcode = '22023'; end if;
  perform private.messenger_sweep();
  if not coalesce((select is_on from private.cats where desk = 'messenger'), false) then return jsonb_build_object('state', 'off'); end if;
  insert into private.messenger_seen (mid) values (md5(p_mid)) on conflict do nothing;
  if not found then return jsonb_build_object('state', 'dup'); end if;
  insert into private.messenger_chat (sender) values (p_sender) on conflict do nothing;
  v_first := found;
  select * into r from private.messenger_chat where sender = p_sender for update; -- hai tin của một người tới cùng lúc thì xếp hàng
  if r.human_until <= now() then r.human_until := null; r.turns := '[]'; v_first := true; end if;
  v_was_human := r.human_until is not null;
  if p_want = 'bot' and v_was_human then r.human_until := null; v_was_human := false; v_first := true; end if;
  if r.day is distinct from v_today then r.day := v_today; r.hits := 0; end if;
  r.hits := r.hits + 1;
  if p_want = 'human' and not v_was_human then r.human_until := now() + interval '24 hours'; r.turns := '[]'; v_state := 'human_start';
  elsif v_was_human then v_state := 'human';
  elsif r.hits > least(greatest(p_per_day, 1), 500) then v_state := 'limit';
  else
    insert into private.messenger_day as d (day, hits) values (v_today, 1) on conflict (day) do update set hits = d.hits + 1 returning hits into v_all;
    if v_all > least(greatest(p_all_day, 1), 100000) then v_state := 'busy'; end if;
  end if;
  if v_state in ('limit', 'busy') then v_tell := r.told_at is null or r.told_at < now() - interval '6 hours'; if v_tell then r.told_at := now(); end if; end if;
  update private.messenger_chat set turns = r.turns, lang = coalesce(p_lang, r.lang), human_until = r.human_until, told_at = r.told_at, day = r.day, hits = r.hits, seen_at = now() where sender = p_sender;
  return jsonb_build_object('state', v_state, 'first', v_first, 'tell', v_tell, 'lang', coalesce(p_lang, r.lang),
    'turns', case when v_state = 'ok' then coalesce((select jsonb_agg(jsonb_build_object('role', x ->> 'role', 'content', x ->> 'content') order by n) from jsonb_array_elements(r.turns) with ordinality e(x, n)), '[]') else '[]'::jsonb end);
end $$;

-- Sen trả lời xong: giữ câu hỏi và câu trả lời (hàm đã che số) làm ngữ cảnh cho câu sau. Chỉ giữ 6 câu gần nhất.
create function public.messenger_keep(p_sender text, p_user text, p_reply text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(btrim(p_user), '') = '' or coalesce(btrim(p_reply), '') = '' then return; end if;
  update private.messenger_chat c set turns = (select jsonb_agg(x order by n) from (select x, n from jsonb_array_elements(c.turns
      || jsonb_build_array(jsonb_build_object('role', 'user', 'content', left(p_user, 500), 'at', now()), jsonb_build_object('role', 'assistant', 'content', left(p_reply, 1500), 'at', now()))) with ordinality e(x, n) order by n desc limit 6) y)
    where c.sender = p_sender and c.human_until is null;
end $$;

revoke execute on function public.messenger_take(text, text, text, text, int, int), public.messenger_keep(text, text, text), private.messenger_sweep() from public, anon, authenticated;
grant execute on function public.messenger_take(text, text, text, text, int, int), public.messenger_keep(text, text, text) to service_role;
-- Không ai nhắn thì vẫn dọn mỗi giờ.
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('v17-messenger-sweep', '17 * * * *', 'select private.messenger_sweep()'); end if; end $$;
commit;
