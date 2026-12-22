#!/usr/bin/env bash
# Tạo một Postgres tạm, chạy schema.sql + migrations + kiểm thử quyền, rồi xóa. Không chạm tới Supabase.
# Cần PostgreSQL 15+ (initdb, pg_ctl, psql). Không chạy bằng root.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
bin="${PG_BIN:-$(pg_config --bindir 2>/dev/null || ls -d /usr/lib/postgresql/*/bin | tail -1)}"
dir="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
"$bin/initdb" -D "$dir/data" -U postgres -A trust --locale=C.UTF-8 -E UTF8 >/dev/null
"$bin/pg_ctl" -D "$dir/data" -o "-k $dir -c listen_addresses='' -c fsync=off" -w start >/dev/null
sql() { psql -h "$dir" -U postgres -qX -v ON_ERROR_STOP=1 "$@"; }
sql -f "$here/tests/00_local_stub.sql"
sql -f "$here/schema.sql"
for f in "$here"/migrations/*.sql; do sql -f "$f"; done
for f in "$here"/tests/[1-9]*_test.sql; do sql -f "$f" | grep -E 'LỖI|đạt'; done
