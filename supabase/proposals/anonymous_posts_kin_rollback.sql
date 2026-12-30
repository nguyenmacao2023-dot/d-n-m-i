-- Hoàn tác anonymous_posts_kin.sql: về đúng bản anonymous_posts.sql. Chạy TRƯỚC anonymous_posts_rollback.sql nếu gỡ cả hai.
-- Không mất bài, bình luận hay tin nào. Mã chống gửi trùng của bình luận ẩn danh được chép trả về cột post_comments.client_id
-- (tức là chỗ lộ số 2 mở lại, đúng như trước bản vá).
begin;
drop policy "anon listing images: quota" on storage.objects;
drop function private.can_upload_anon();

-- Bản ở anonymous_posts.sql.
create or replace function public.add_anon_comment(p_post uuid, p_parent uuid, p_content text, p_client uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid(); v_old uuid;
begin
  if auth.uid() is null or not private.can_view_post(p_post) then raise exception 'Không bình luận được' using errcode = '42501'; end if;
  if btrim(coalesce(p_content, '')) = '' then raise exception 'Bình luận đang trống' using errcode = '23514'; end if;
  select c.id into v_old from public.post_comments c join private.anon_authors a on a.kind = 'comment' and a.id = c.id
    where a.user_id = auth.uid() and c.client_id = p_client;
  if found then return v_old; end if;
  -- Chỉ xét chặn với người đứng tên thật. Xét cả chủ bài ẩn danh thì chặn thử rồi bình luận là đoán ra họ.
  if exists (select 1 from (select p.author_id as o from public.posts p where p.id = p_post
      union all select c.author_id from public.post_comments c where c.id = p_parent) x
      where private.is_blocked(auth.uid(), x.o)) then
    raise exception 'Không thực hiện được với người này' using errcode = 'CB001';
  end if;
  -- Ghi người thật trước, để bộ báo tin không báo cho chính người vừa viết.
  insert into private.anon_authors values ('comment', v_id, auth.uid());
  insert into public.post_comments (id, post_id, author_id, parent_id, content, client_id)
    values (v_id, p_post, '00000000-0000-4000-8000-00000000a0a0', p_parent, btrim(p_content), p_client);
  return v_id;
end $$;

-- Trả mã về cột cũ. Hai người ẩn danh trùng mã (gần như không thể xảy ra) thì dòng sau giữ trống, không dừng việc hoàn tác.
update public.post_comments c set client_id = a.client_id from private.anon_authors a
  where a.kind = 'comment' and a.id = c.id and a.client_id is not null
    and not exists (select 1 from public.post_comments o where o.author_id = c.author_id and o.client_id = a.client_id)
    and a.id = (select min(b.id::text)::uuid from private.anon_authors b where b.kind = 'comment' and b.client_id = a.client_id);
drop index private.anon_authors_client_idx;
alter table private.anon_authors drop column client_id;
alter table private.anon_authors disable row level security;
commit;
