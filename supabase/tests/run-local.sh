#!/bin/bash
# اجرای تست‌های دسترسی سرور روی یک PostgreSQL محلی خالی (نه روی پروژه واقعی!)
# نیازمند psql و PostgreSQL 15 یا بالاتر. اتصال از PGHOST/PGPORT/PGUSER خوانده می‌شود:
#   PGHOST=localhost PGPORT=5432 PGUSER=postgres ./supabase/tests/run-local.sh
set -e
cd "$(dirname "$0")"
DB=nojavan_access_test
psql -d postgres -q -c "drop database if exists $DB" -c "create database $DB"
for f in 00_local_supabase_shim.sql ../migrations/202611180001_core.sql ../migrations/202611180002_storage.sql 01_seed.sql; do
  psql -d $DB -q -v ON_ERROR_STOP=1 -f "$f" 2>&1 | grep -v NOTICE || true
done
psql -d $DB -q -f 02_access_tests.sql 2>&1 | grep -E "PASS|FAIL|ERROR|passed|^ +[0-9]+ \| +[0-9]+$"
