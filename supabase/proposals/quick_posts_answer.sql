-- Bot hỏi lại người gửi, họ trả lời ngay trong web rồi bot viết lại. Chạy sau quick_posts_ai.sql, TRƯỚC khi cài hàm viet-tin bản mới.
alter table public.quick_posts add column answers integer not null default 0, add column answered_at timestamptz;

-- Người gửi chỉ thấy tin chờ của chính mình.
create function public.my_quick_posts() returns table (id uuid, created_at timestamptz, body text, phone text, draft jsonb, answers integer)
language sql security definer set search_path = '' stable as $$
  select q.id, q.created_at, left(q.body, 200), q.phone, q.draft, q.answers from public.quick_posts q where q.user_id = auth.uid() order by q.created_at desc limit 10
$$;

-- Trả lời tối đa 3 lần một tin: mỗi lần AI viết lại là một lần tốn tiền.
create function public.answer_quick_post(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_text text := btrim(coalesce(p_text, ''));
begin
  if char_length(v_text) not between 1 and 500 then raise exception 'Câu trả lời không hợp lệ' using errcode = '22P02'; end if;
  update public.quick_posts set body = left(body || E'\n\nNgười gửi trả lời: ' || v_text, 3000), draft = null, ai_tried_at = null, answered_at = now(), answers = answers + 1
    where id = p_id and user_id = auth.uid() and answers < 3 and char_length(body) < 2400;
  if not found then raise exception 'Không trả lời thêm được cho tin này' using errcode = '42501'; end if;
end $$;

revoke all on function public.my_quick_posts(), public.answer_quick_post(uuid, text) from public, anon;
grant execute on function public.my_quick_posts(), public.answer_quick_post(uuid, text) to authenticated;
