#!/usr/bin/env bash
# Tạo một Postgres tạm, chạy schema.sql + migrations + audit_fixes (tức là đúng database đang dùng), kiểm thử quyền, rồi xóa. Không chạm tới Supabase.
# Sau đó thử từng đề xuất CHƯA áp dụng trên bản sao riêng: trước khi vá phải có mục hỏng, vá rồi phải đạt hết, hoàn tác xong thì quyền và hàm phải y như cũ.
# Cần PostgreSQL 15+ (initdb, pg_ctl, psql, pg_dump). Không chạy bằng root. Thoát khác 0 nếu có bất kỳ dòng LỖI nào.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
bin="${PG_BIN:-$(pg_config --bindir 2>/dev/null || ls -d /usr/lib/postgresql/*/bin | tail -1)}"
dir="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
"$bin/initdb" -D "$dir/data" -U postgres -A trust --locale=C.UTF-8 -E UTF8 >/dev/null
"$bin/pg_ctl" -D "$dir/data" -o "-k $dir -c listen_addresses='' -c fsync=off" -w start >/dev/null
db=postgres
sql() { psql -h "$dir" -U postgres -d "$db" -qX -v ON_ERROR_STOP=1 "$@"; }
bad=0
check() { # tệp kiểm thử, có in tên tệp
  local out; out="$(sql -f "$1" | grep -E 'LỖI|đạt')"
  printf '%-34s %s\n' "$(basename "$1")" "$out"
  if grep -q 'LỖI' <<<"$out"; then bad=1; fi
}
sql -f "$here/tests/00_local_stub.sql"
sql -f "$here/schema.sql"
for f in "$here"/migrations/*.sql "$here/proposals/audit_fixes.sql"; do sql -f "$f"; done
psql -h "$dir" -U postgres -d template1 -qX -c 'create database sach template postgres' # bản chưa có dữ liệu thử
for f in "$here"/tests/[1-9]*_test.sql "$here/proposals/audit_fixes_test.sql"; do check "$f"; done

shape() { "$bin/pg_dump" -h "$dir" -U postgres -d "$db" --schema-only -n public -n private -n storage | grep -vE "^\\\\(un)?restrict |^    '(listing_(match|offer)|friend_(request|accepted)|friends)',?$" | sed "s/^\\(    '[a-z_]*'\\),$/\\1/"; } # Postgres không gỡ được giá trị của một danh sách loại
goc=postgres
fresh() { psql -h "$dir" -U postgres -d template1 -qX -c "set client_min_messages = warning" -c "drop database if exists $db" -c "create database $db template $goc"; }
try_one() { # một đề xuất: hỏng khi chưa vá, đạt khi đã vá, hoàn tác sạch
  fresh
  shape > "$dir/truoc"
  holes="$(sql -f "$here/proposals/${db}_test.sql" | grep 'LỖI:' | sed 's/LỖI:/chưa vá thì hỏng:/' || true)"
  if [ -n "$holes" ]; then echo "$holes"; else echo 'LỖI: bài thử không tái hiện được lỗi khi chưa vá'; bad=1; fi
  fresh
  sql -f "$here/proposals/$db.sql"
  check "$here/proposals/${db}_test.sql"
  sql -f "$here/proposals/${db}_rollback.sql"
  shape > "$dir/sau"
  if diff "$dir/truoc" "$dir/sau"; then echo 'hoàn tác: cấu trúc và quyền y như trước'; else echo 'LỖI: hoàn tác chưa sạch'; bad=1; fi
}
for db in security_fixes block_scope; do echo "--- $db (đã áp dụng ngày 24 và 25/12/2026)"; try_one; done
# Các đề xuất sau chạy trên database đã có hai bản trên, đúng như database đang dùng.
db=da_co; fresh; for f in security_fixes block_scope; do sql -f "$here/proposals/$f.sql"; done; goc=da_co
new='room_location search_words saved_searches'
for db in $new; do echo "--- $db (đã áp dụng ngày 25/12/2026)"; try_one; done
for f in $new; do db=da_co; sql -f "$here/proposals/$f.sql"; done; goc=da_co # đúng như Production trước khi có Đăng nhanh
db=listing_offers; echo '--- listing_offers (đã áp dụng ngày 28/12/2026)'; try_one
quick='quick_posts quick_posts_shots quick_posts_source quick_posts_draft quick_posts_phone quick_posts_split quick_posts_limit'
echo '--- quick_posts (bảy tệp, thêm bảng và hàm mới)'; db=quick_posts; fresh; shape > "$dir/truoc"
for f in $quick; do sql -1 -f "$here/proposals/$f.sql"; done
check "$here/proposals/quick_posts_test.sql"
sql -f "$here/proposals/quick_posts_rollback.sql"; shape > "$dir/sau"
if diff "$dir/truoc" "$dir/sau"; then echo 'hoàn tác: cấu trúc và quyền y như trước'; else echo 'LỖI: hoàn tác chưa sạch'; bad=1; fi
# Production đang có thêm: tài khoản người gửi, AI viết ngay. quick_posts_handover chưa có bài thử ở đây; anonymous_posts thử ở cuối, trên bản da_du.
goc_cu=$goc; db=da_co_nhanh; fresh; for f in $quick quick_posts_account quick_posts_ai; do sql -f "$here/proposals/$f.sql"; done; goc=da_co_nhanh
db=quick_posts_push; echo "--- $db"; try_one
db=da_co_bao; fresh; for f in quick_posts_push quick_posts_answer quick_posts_push_ask; do sql -f "$here/proposals/$f.sql"; done; goc=da_co_bao
for db in office quick_posts_skip; do echo "--- $db"; try_one; done
# Đội mèo mới: công tắc và Phóng viên, rồi bản đồ người Việt, rồi Quanh đây; mỗi tệp chạy trên bản đã có tệp trước.
goc_bao=$goc; db=da_co_vp; fresh; sql -f "$here/proposals/office.sql"; goc=da_co_vp
for f in doi_meo ban_do_viet quanh_day ban_do_dong; do db=$f; echo "--- $db"; try_one; db="co_$f"; fresh; sql -f "$here/proposals/$f.sql"; goc="co_$f"; done
db=merchant_pages; echo "--- $db (đã áp dụng ngày 28/12/2026)"; try_one
db=near_say_safe; echo "--- $db (đã áp dụng ngày 28/12/2026)"; try_one
db=no_cu; echo "--- $db (đã áp dụng ngày 28/12/2026)"; try_one
db=co_merchant; fresh; sql -f "$here/proposals/merchant_pages.sql"; goc=co_merchant; db=boost_4h; echo "--- $db"; try_one
for db in link_limit voice_limit sen_wrong anh_noi; do echo "--- $db"; try_one; done
goc=$goc_bao
db=da_co_tach; fresh; sql -f "$here/proposals/quick_posts_split_text.sql"; goc=da_co_tach; db=quick_posts_place; echo "--- $db"; try_one
# Sửa lỗi soát ngày 30/12/2026: chạy trên bản có đủ mọi phần nó đụng tới.
goc=co_merchant; db=da_du; fresh; for f in near_say_safe no_cu boost_4h quick_posts_skip quick_posts_split_text quick_posts_place quick_posts_handover; do sql -f "$here/proposals/$f.sql"; done
goc=da_du; db=soat_loi_1230; echo "--- $db"; try_one
for f in quanh_day ban_do_dong near_say_safe no_cu boost_4h quick_posts_skip quick_posts_place; do fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/${f}_test.sql"; done # bản vá không làm hỏng bài thử cũ
goc=da_du; db=quick_posts_resend; echo "--- $db"; try_one
# Chuông Telegram cho quản trị viên (chưa áp dụng ở đâu): thêm một trigger trên messages, chạy trên bản có đủ mọi phần của chat.
goc=da_du; db=chuong_telegram; echo "--- $db (đã áp dụng ngày 31/12/2026)"; try_one
# Bot hỗ trợ: cần chuông Telegram có trước (dùng chung khóa).
goc=da_du; db=da_chuong; fresh; sql -f "$here/proposals/chuong_telegram.sql"; goc=da_chuong; db=bot_ho_tro; echo "--- $db (bản thử đã áp dụng ngày 31/12/2026)"; try_one; goc=da_du
db=bot_ho_tro_mo_dau; echo "--- $db"; try_one
# Lương quy về tháng (chưa áp dụng ở đâu): chạy trên bản có tìm kiếm đã lưu, vì nó thay hàm fits_search.
goc=da_du; db=salary_unit; echo "--- $db (chưa áp dụng)"; try_one
for f in saved_searches search_words; do fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/${f}_test.sql"; done # cột mới và hàm fits_search mới không làm hỏng bài thử cũ
# Tìm kiếm lưu hiểu từ đồng nghĩa đa ngôn ngữ (chưa áp dụng ở đâu): chạy trên bản đã có salary_unit.sql.
goc=da_du; db=co_salary; fresh; sql -f "$here/proposals/salary_unit.sql"; goc=co_salary; db=saved_searches_smart; echo "--- $db (chưa áp dụng)"; try_one
for f in saved_searches salary_unit; do fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/${f}_test.sql"; done
goc=da_du
# Kiểm tra lừa đảo (chưa áp dụng ở đâu): bảng và hàm mới, không đụng phần sẵn có.
goc=da_du; db=scam_reports; echo "--- $db (chưa áp dụng)"; try_one
# Trang quán và báo cáo tuần (chưa áp dụng ở đâu): nhận quán trên bản đồ (bảng và hàm mới), và ngôn ngữ của người xem cửa hàng (thêm một cột, một hàm).
goc=da_du; for db in nhan_quan bao_cao_quan; do echo "--- $db (chưa áp dụng)"; try_one; done
goc=co_merchant; fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/merchant_pages_test.sql"; goc=da_du # cột mới không làm hỏng bài thử số liệu cũ
# Thực đơn nhiều thứ tiếng (chưa áp dụng ở đâu): bảng và hàm mới, không đụng phần sẵn có.
goc=da_du; db=thuc_don; echo "--- $db (chưa áp dụng)"; try_one
# Lương thật của nghề mình (chưa áp dụng ở đâu): một bảng kín và bốn hàm mới, không đụng phần sẵn có.
goc=da_du; db=luong_nghe; echo "--- $db (chưa áp dụng)"; try_one
# Biên bản nhận phòng, mức 2 (chưa áp dụng ở đâu): ba bảng và kho ảnh riêng tư mới, không đụng phần sẵn có.
goc=da_du; db=bien_ban_phong; echo "--- $db (chưa áp dụng)"; try_one
# Đợt chuẩn bị ngày 30/12/2026, chưa chạy ở đâu: dấu xác minh, tên thành viên với khách, chỉ mục sắp xếp. Mỗi tệp thử riêng trên bản da_du.
for db in badge_reset authors_private listing_sort_indexes; do echo "--- $db"; try_one; done
# authors_private không làm hỏng bài thử gốc. Bỏ hai tệp có mục bản vá CỐ Ý đổi, phải sửa theo khi bản vá vào database gốc:
# 95_avatars (khách không còn thấy ảnh của người chưa đăng gì) và 99g (danh sách hàm private mở cho thành viên có thêm guest_sees_author).
goc=sach; db=kin_ten; fresh; sql -f "$here/proposals/authors_private.sql"
for f in "$here"/tests/[1-9]*_test.sql; do case "$f" in *95_avatars*|*99g_*) continue;; esac; check "$f"; done
# Đăng ẩn danh: anonymous_posts.sql (staging đã có, Production chưa), rồi bản bịt lỗ anonymous_posts_kin.sql chạy trên bản đã có tệp trước.
goc=da_du; db=anonymous_posts; echo "--- $db"; try_one
db=co_an_danh; fresh; sql -f "$here/proposals/anonymous_posts.sql"; goc=co_an_danh; db=anonymous_posts_kin; echo "--- $db"; try_one
fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/anonymous_posts_test.sql" # có bản bịt lỗ thì bài thử của tệp gốc vẫn đạt
echo '--- đợt 30/12 cùng lúc: năm tệp trên một database, rồi hoàn tác theo thứ tự ngược'
dot='badge_reset authors_private listing_sort_indexes anonymous_posts anonymous_posts_kin'
goc=da_du; db=dot_3012; fresh; shape > "$dir/truoc"; for f in $dot; do sql -f "$here/proposals/$f.sql"; done
goc=dot_3012; for f in $dot quick_posts_resend; do db=thu_chung; fresh; [ $f = quick_posts_resend ] && sql -f "$here/proposals/$f.sql"; check "$here/proposals/${f}_test.sql"; done
db=dot_3012; for f in anonymous_posts_kin anonymous_posts listing_sort_indexes authors_private badge_reset; do sql -f "$here/proposals/${f}_rollback.sql"; done; shape > "$dir/sau"
if diff "$dir/truoc" "$dir/sau"; then echo 'hoàn tác: cấu trúc và quyền y như trước'; else echo 'LỖI: hoàn tác chưa sạch'; bad=1; fi
goc=$goc_cu
echo '--- video (bảng và hàm mới)'; db=video; goc=da_co; fresh; shape > "$dir/truoc"
sql -f "$here/proposals/video.sql"; check "$here/proposals/video_test.sql"
sql -f "$here/proposals/video_rollback.sql"; shape > "$dir/sau"
if diff "$dir/truoc" "$dir/sau"; then echo 'hoàn tác: cấu trúc và quyền y như trước'; else echo 'LỖI: hoàn tác chưa sạch'; bad=1; fi
# Hai bản vá tiếp theo cho tệp đã chạy trên staging.
goc=da_co; db=da_co_video; fresh; sql -f "$here/proposals/video.sql"; goc=da_co_video; db=video_han_muc; echo "--- $db"; try_one
goc=co_merchant; db=da_co_link; fresh; sql -f "$here/proposals/link_limit.sql"; goc=da_co_link; db=link_limit_hoa; echo "--- $db"; try_one
fresh; sql -f "$here/proposals/$db.sql"; check "$here/proposals/link_limit_test.sql" # bản vá không làm hỏng bài thử cũ
goc=da_du; db=da_co_anh; fresh; for f in soat_loi_1230 anh_noi; do sql -f "$here/proposals/$f.sql"; done; goc=da_co_anh; db=anh_noi_khoa; echo "--- $db"; try_one
# Thông báo đẩy tiếng Indonesia (chưa áp dụng ở đâu): chỉ nới ràng buộc ngôn ngữ của bảng máy nhận thông báo.
goc=da_du; db=push_lang_id; echo "--- $db (chưa áp dụng)"; try_one
# Nơi nói tiếng của bạn (chưa áp dụng ở đâu): hai bảng và năm hàm mới cho "tiếng nói được ở đây", không đụng phần sẵn có.
goc=da_du; db=noi_tieng; echo "--- $db (chưa áp dụng)"; try_one
# Bạn bè 2 chiều, QR kết bạn và mục giới thiệu hồ sơ (chưa áp dụng ở đâu): chạy trên bản có authors_private và ban_do_dong.
goc=da_du; db=co_kin; fresh; sql -f "$here/proposals/authors_private.sql"; goc=co_kin; db=ban_be; echo "--- $db (chưa áp dụng)"; try_one
# Bản đồ cá nhân đồng bộ tài khoản (chưa áp dụng ở đâu): bảng riêng tư, kho ảnh riêng tư và bốn hàm.
goc=da_du; db=personal_pins; echo "--- $db (chưa áp dụng)"; try_one
# Nhóm tương trợ (chưa áp dụng ở đâu): bảy bảng riêng tư và mười sáu hàm.
goc=da_du; db=groups; echo "--- $db (chưa áp dụng)"; try_one
# Thông báo đẩy cho Nhóm tương trợ (chưa áp dụng ở đâu): chạy trên bản đã có groups.sql.
goc=da_du; db=co_groups; fresh; sql -f "$here/proposals/groups.sql"; goc=co_groups; db=groups_push; echo "--- $db (chưa áp dụng)"; try_one; goc=da_du
# Nhắc hạn giấy tờ và mốc tỷ giá nền (chưa áp dụng ở đâu): chạy thử trên bản da_du.
goc=da_du; db=personal_alerts_push; echo "--- $db (chưa áp dụng)"; try_one
goc=da_du; db=co_opt_base; fresh; for f in salary_unit voice_limit sen_wrong; do sql -f "$here/proposals/$f.sql"; done
goc=co_opt_base; db=db_optimize; echo "--- $db"; try_one; goc=da_du
echo '--- đợt mới gộp chung: sáu đề xuất trên cùng một database, thử từng bài và hoàn tác ngược'
dot_moi='personal_pins groups groups_push saved_searches_smart personal_alerts_push bien_ban_phong'
goc=da_du; db=dot_moi_all; fresh; sql -f "$here/proposals/salary_unit.sql"; shape > "$dir/truoc"
for f in $dot_moi; do sql -f "$here/proposals/$f.sql"; done
goc=dot_moi_all; for f in $dot_moi; do db=thu_chung; fresh; check "$here/proposals/${f}_test.sql"; done
db=dot_moi_all; for f in bien_ban_phong personal_alerts_push saved_searches_smart groups_push groups personal_pins; do sql -f "$here/proposals/${f}_rollback.sql"; done; shape > "$dir/sau"
if diff "$dir/truoc" "$dir/sau"; then echo 'hoàn tác đợt mới: cấu trúc và quyền y như trước'; else echo 'LỖI: hoàn tác đợt mới chưa sạch'; bad=1; fi
echo '--- mọi đề xuất cùng lúc: chạy lại toàn bộ bài thử'
goc=sach; db=day_du; fresh; for f in security_fixes block_scope $new listing_offers $quick; do sql -f "$here/proposals/$f.sql"; done
for f in "$here"/tests/[1-9]*_test.sql "$here/proposals/audit_fixes_test.sql"; do check "$f"; done
for f in $new listing_offers quick_posts; do check "$here/proposals/${f}_test.sql"; done
exit $bad
