#!/bin/sh
# 임시 Postgres를 띄워 SQL을 확인하고 지워요. Postgres(initdb, pg_ctl, psql)가 필요해요.
set -e
cd "$(dirname "$0")/../.."
export PATH="$PATH:$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)"
dir=$(mktemp -d)
trap 'pg_ctl -D "$dir/db" -m immediate stop >/dev/null 2>&1; rm -rf "$dir"' EXIT
initdb -D "$dir/db" -E UTF8 --locale=C.UTF-8 -U postgres -A trust >/dev/null
pg_ctl -D "$dir/db" -w -o "-k $dir -c listen_addresses=''" -l "$dir/log" start >/dev/null
for f in tests/server/supabase-stub.sql supabase/social.sql supabase/subscriptions.sql supabase/subscriptions.sql supabase/moderation.sql supabase/moderation.sql tests/server/subscriptions.sql tests/server/moderation.sql tests/server/handles.sql; do
  psql -h "$dir" -U postgres -q -v ON_ERROR_STOP=1 -o /dev/null -f "$f" 2>&1 | grep -v NOTICE || true
done | tee "$dir/out"
grep -q 'SQL OK' "$dir/out" && grep -q 'MODERATION OK' "$dir/out" && grep -q 'HANDLES OK' "$dir/out"
