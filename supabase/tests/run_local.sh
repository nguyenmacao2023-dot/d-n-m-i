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
for f in "$here"/tests/[1-9]*_test.sql "$here/proposals/audit_fixes_test.sql"; do check "$f"; done

shape() { "$bin/pg_dump" -h "$dir" -U postgres -d "$db" --schema-only -n public -n private -n storage | grep -vE '^\\(un)?restrict '; }
fresh() { psql -h "$dir" -U postgres -d template1 -qX -c "set client_min_messages = warning" -c "drop database if exists $db" -c "create database $db template postgres"; }
for db in security_fixes block_scope room_location; do
  echo "--- đề xuất $db (CHƯA áp dụng)"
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
done
exit $bad
