-- Nút "Sen nói sai rồi": người dùng tự bấm thì mới gửi câu hỏi và câu trả lời đó về cho quản trị viên xem để dạy lại Sen. Không bấm thì không lưu gì.
-- Lưu: câu hỏi, câu trả lời, lời góp ý nếu có, ngày gửi. Có ghi ai gửi để giữ mức 20 câu một ngày và để xóa theo tài khoản, nhưng danh sách không cho quản trị viên thấy.
-- Tự xóa sau 90 ngày. Hoàn tác: sen_wrong_rollback.sql. Thử ở máy: bash supabase/tests/run_local.sh
begin;

create table private.sen_wrong (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 500),
  answer text not null check (char_length(answer) between 1 and 1500),
  note text check (char_length(note) between 1 and 300),
  created_at timestamptz not null default now());
create index sen_wrong_user on private.sen_wrong (user_id);
create index sen_wrong_created on private.sen_wrong (created_at);
revoke all on private.sen_wrong from public, anon, authenticated;

create function public.report_sen(p_question text, p_answer text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_question text := btrim(p_question); v_answer text := btrim(p_answer); v_note text := nullif(btrim(p_note), '');
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  if coalesce(char_length(v_question), 0) not between 1 and 500 or coalesce(char_length(v_answer), 0) not between 1 and 1500 or char_length(v_note) > 300
  then raise exception 'Câu không hợp lệ' using errcode = '22023'; end if;
  perform private.count_action('sen_wrong', 20, 86400);
  delete from private.sen_wrong where created_at < now() - interval '90 days';
  insert into private.sen_wrong (user_id, question, answer, note) values (v_me, v_question, v_answer, v_note);
end $$;

create function public.sen_wrong_list() returns table (id uuid, question text, answer text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  return query select w.id, w.question, w.answer, w.note, w.created_at from private.sen_wrong w order by w.created_at desc limit 200;
end $$;

create function public.sen_wrong_done(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  delete from private.sen_wrong where id = p_id;
end $$;

revoke execute on function public.report_sen(text, text, text), public.sen_wrong_list(), public.sen_wrong_done(uuid) from public, anon;
grant execute on function public.report_sen(text, text, text), public.sen_wrong_list(), public.sen_wrong_done(uuid) to authenticated;
commit;
