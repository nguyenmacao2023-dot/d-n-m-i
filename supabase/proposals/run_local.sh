#!/usr/bin/env bash
# Thử đề xuất trên Postgres tạm: cài, hoàn tác và so cấu trúc với lúc đầu, cài lại rồi chạy toàn bộ kiểm thử cũ và mới. Không chạm tới Supabase.
# Cần PostgreSQL 15+. Không chạy bằng root.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
bin="${PG_BIN:-$(pg_config --bindir 2>/dev/null || ls -d /usr/lib/postgresql/*/bin | tail -1)}"
dir="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
"$bin/initdb" -D "$dir/data" -U postgres -A trust --locale=C.UTF-8 -E UTF8 >/dev/null
"$bin/pg_ctl" -D "$dir/data" -o "-k $dir -c listen_addresses='' -c fsync=off" -w start >/dev/null
sql() { psql -h "$dir" -U postgres -qX -v ON_ERROR_STOP=1 "$@"; }
dump() { "$bin/pg_dump" -h "$dir" -U postgres --schema-only -n public -n private postgres | grep -v '^\\\(un\)\?restrict'; }
sql -f "$here/tests/00_local_stub.sql"
sql -f "$here/schema.sql"
for f in "$here"/migrations/*.sql; do sql -f "$f"; done
dump > "$dir/before"
sql -f "$here/proposals/places.sql"
sql -f "$here/proposals/places_rollback.sql"
dump > "$dir/after"
diff "$dir/before" "$dir/after" && echo "hoàn tác: cấu trúc và quyền y như trước"
sql -f "$here/proposals/places.sql"
for f in "$here"/tests/[1-9]*_test.sql "$here/proposals/places_test.sql"; do echo -n "$(basename "$f"): "; sql -f "$f" | grep -E 'LỖI|đạt'; done
