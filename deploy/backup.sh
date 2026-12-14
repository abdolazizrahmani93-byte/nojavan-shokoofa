#!/usr/bin/env bash
# Nojavan Shokoofa — database + uploaded files backup (kept 14 days in /opt/nojavan/backups)
# Run manually any time:  nojavan-backup
set -Eeuo pipefail
APP_DIR=/opt/nojavan
KEEP_DAYS=${KEEP_DAYS:-14}
cd "$APP_DIR"
set -a; . ./.env; set +a
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p backups
docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" exec -T db \
  pg_dump -h localhost -U supabase_admin -d postgres -Fc \
  -n public -n auth -n storage -f "/backups/db_$STAMP.dump"
tar -czf "backups/files_$STAMP.tar.gz" -C volumes storage 2>/dev/null || true
find backups -type f \( -name 'db_*.dump' -o -name 'files_*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "Backup saved: $APP_DIR/backups/db_$STAMP.dump"
