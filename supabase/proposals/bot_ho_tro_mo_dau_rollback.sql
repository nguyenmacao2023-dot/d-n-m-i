-- Hoàn tác bot_ho_tro_mo_dau.sql. Các cặp đã được mở sẵn thì vẫn là đã chấp nhận.
begin;
drop trigger chat_pairs_open_to_admin on private.chat_pairs;
drop function private.open_to_admin();
commit;
