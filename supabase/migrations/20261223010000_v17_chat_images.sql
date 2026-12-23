-- Gửi ảnh trong chat. Kho ảnh riêng, chỉ người trong cuộc trò chuyện mở được. Không xóa dữ liệu:
-- ràng buộc độ dài tin được thay bằng bản cho phép tin chỉ có ảnh, hai hàm được tạo lại vì đổi tham số hoặc cột trả về.
begin;

-- ---------------------------------------------------------------- 1. Tin nhắn có ảnh
alter table public.messages
  add column image_path text,
  add constraint message_image_own check (image_path ~ ('^' || sender_id::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$')),
  drop constraint message_length,
  add constraint message_length check (char_length(btrim(body)) <= 2000 and (image_path is not null or btrim(body) <> ''));
create unique index messages_image_idx on public.messages (image_path) where image_path is not null; -- một tệp chỉ thuộc một tin

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('chat-images', 'chat-images', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;

drop function public.send_message(uuid, text, uuid);
create function public.send_message(p_conversation uuid, p_body text, p_client_id uuid, p_image text default null) returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_me uuid := auth.uid(); v_other uuid; v_id uuid; v_at timestamptz;
begin
  if v_me is null then raise exception 'Cần đăng nhập' using errcode = '42501'; end if;
  select case when c.buyer_id = v_me then c.seller_id else c.buyer_id end into v_other from public.conversations c
    where c.id = p_conversation and (c.buyer_id = v_me or (c.seller_id = v_me and c.last_message_at is not null));
  if v_other is null then raise exception 'Bạn không ở trong cuộc trò chuyện này' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || v_me::text, 0));
  -- Gửi lại đúng tin đã lưu thì trả về tin cũ, không ghi thêm.
  select m.id, m.created_at into v_id, v_at from public.messages m where m.conversation_id = p_conversation and m.sender_id = v_me and m.client_id = p_client_id;
  if v_id is null then
    if private.is_blocked(v_me, v_other) then raise exception 'Không nhắn được cho người này' using errcode = 'CB001'; end if;
    if (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 minute') >= 20
      or (select count(*) from public.messages m where m.sender_id = v_me and m.created_at > now() - interval '1 day') >= 1000 then
      raise exception 'Gửi quá nhanh' using errcode = 'PT429';
    end if;
    if p_image is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-images' and o.name = p_image) then
      raise exception 'Chưa có ảnh này trong kho' using errcode = '22023';
    end if;
    -- clock_timestamp: thứ tự theo lúc ghi thật, kể cả khi phải chờ khóa.
    insert into public.messages (conversation_id, sender_id, body, client_id, image_path, created_at) values (p_conversation, v_me, btrim(p_body), p_client_id, p_image, clock_timestamp())
      returning messages.id, messages.created_at into v_id, v_at;
    update public.conversations c set last_message_at = v_at, updated_at = v_at where c.id = p_conversation;
    perform private.ping(v_other, 'message', p_conversation);
    perform private.ping(v_me, 'message', p_conversation); -- các máy khác của người gửi
  end if;
  return query select v_id, v_at;
end $$;

-- ---------------------------------------------------------------- 2. Quản trị viên mở nội dung bị báo cáo, nay kèm ảnh
-- Báo cáo cuộc trò chuyện: 20 tin cuối trước lúc báo cáo. Báo cáo một tin: đúng tin đó. Chỉ khi báo cáo còn mở, lần nào cũng ghi nhật ký.
drop function public.admin_report_chat(uuid);
create function public.admin_report_chat(p_report uuid) returns table (sender_name text, body text, created_at timestamptz, image_path text)
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not private.is_admin() then raise exception 'Chỉ quản trị viên được thực hiện' using errcode = '42501'; end if;
  select * into r from public.reports x where x.id = p_report and x.target_type in ('conversation', 'message') and x.status in ('open', 'reviewing');
  if r.id is null then raise exception 'Không có báo cáo đang mở' using errcode = 'P0002'; end if;
  insert into private.chat_access_log (admin_id, report_id) values (auth.uid(), p_report);
  return query select z.display_name, z.body, z.created_at, z.image_path from (
    select p.display_name, m.body, m.created_at, m.image_path, m.id from public.messages m join public.profiles p on p.id = m.sender_id
    where (r.target_type = 'message' and m.id = r.target_id) or (r.target_type = 'conversation' and m.conversation_id = r.target_id and m.created_at <= r.created_at)
    order by m.created_at desc, m.id desc limit 20) z order by z.created_at, z.id;
end $$;

-- ---------------------------------------------------------------- 3. Ai mở được tệp ảnh
create function private.can_view_chat_image(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.messages m join public.conversations c on c.id = m.conversation_id where m.image_path = p_name and auth.uid() in (c.buyer_id, c.seller_id))
    -- Quản trị viên: chỉ ảnh nằm trong phần vừa mở bằng admin_report_chat, và chỉ khi báo cáo còn mở.
    or (private.is_admin() and exists (select 1 from public.messages m join public.reports r on r.status in ('open', 'reviewing')
        and ((r.target_type = 'message' and r.target_id = m.id) or (r.target_type = 'conversation' and r.target_id = m.conversation_id
          and m.id in (select y.id from public.messages y where y.conversation_id = m.conversation_id and y.created_at <= r.created_at order by y.created_at desc, y.id desc limit 20)))
      where m.image_path = p_name and exists (select 1 from private.chat_access_log l where l.report_id = r.id and l.admin_id = auth.uid())))
$$;
create function private.chat_image_sent(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.messages where image_path = p_name) $$;
create function private.can_upload_chat() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 1000 and count(*) filter (where o.created_at > now() - interval '1 hour') < 60
  from storage.objects o where o.bucket_id = 'chat-images' and o.name collate "C" >= auth.uid()::text || '/' and o.name collate "C" < auth.uid()::text || '0'
$$;

create policy "chat images: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chat images: upload quota" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'chat-images' or (select private.can_upload_chat()));
create policy "chat images: participants read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and ((storage.foldername(name))[1] = auth.uid()::text or private.can_view_chat_image(name)));
-- Ảnh đã gửi thì người gửi không xóa hay tráo được, để còn làm bằng chứng khi có báo cáo. Ảnh chưa gửi thì bỏ được.
create policy "chat images: discard unsent" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-images' and (storage.foldername(name))[1] = auth.uid()::text and not private.chat_image_sent(name));

-- ---------------------------------------------------------------- 4. Ai gọi được hàm nào
revoke execute on function public.send_message(uuid, text, uuid, text), public.admin_report_chat(uuid), private.can_view_chat_image(text), private.chat_image_sent(text), private.can_upload_chat() from public, anon, authenticated;
grant execute on function public.send_message(uuid, text, uuid, text), public.admin_report_chat(uuid), private.can_view_chat_image(text), private.chat_image_sent(text), private.can_upload_chat() to authenticated;

commit;
