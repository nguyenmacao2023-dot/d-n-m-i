-- Hoàn tác groups.sql. Mọi nhóm, bài viết, kèo hẹn và ghim nhóm mất theo; tắt giao diện trước (nhom: false trong js/core/config.js).
begin;
drop function public.admin_group_hide(uuid, boolean),
  public.group_report(text, uuid, text, text),
  public.group_pin_drop(uuid),
  public.group_pin_share(uuid, jsonb),
  public.group_meetup_cancel(uuid),
  public.group_meetup_rsvp(uuid, boolean),
  public.group_meetup_create(uuid, jsonb),
  public.group_post_pin(uuid, boolean),
  public.group_post_drop(uuid),
  public.group_post_add(uuid, text),
  public.group_decide_member(uuid, uuid, text),
  public.group_leave(uuid),
  public.group_join(uuid),
  public.group_create(jsonb),
  public.group_detail(uuid),
  public.group_list(text, text, text, boolean);
drop function private.group_is_staff(uuid, uuid), private.group_role(uuid, uuid);
drop table private.group_reports, private.group_pins, private.group_meetup_rsvps,
  private.group_meetups, private.group_posts, private.group_members, private.groups;
delete from private.throttle where key like 'grp:%';
commit;
