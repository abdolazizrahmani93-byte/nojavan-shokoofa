#!/usr/bin/env bash
# =====================================================================
#  Nojavan Shokoofa — one-step server installer (light Supabase stack)
#  Target: small VPS (1 vCPU / 1 GB RAM), AlmaLinux/Rocky/RHEL 9-10 or Ubuntu/Debian
#  Safe to run again: existing secrets, database and files are kept.
#
#  Usage:   bash deploy/install.sh
#  Options: PUBLIC_URL=http://1.2.3.4  FORCE_PULL=1  SKIP_BUILD=1
# =====================================================================
set -Eeuo pipefail

APP_DIR=/opt/nojavan
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG=/var/log/nojavan-install.log
mkdir -p "$(dirname "$LOG")"
exec > >(tee -a "$LOG") 2>&1

STEP=0
say()  { STEP=$((STEP+1)); printf '\n\033[1;32m[%02d] %s\033[0m\n' "$STEP" "$*"; }
info() { printf '     %s\n' "$*"; }
warn() { printf '\033[1;33m  !! %s\033[0m\n' "$*"; }
die()  {
  printf '\n\033[1;31m  XX %s\033[0m\n' "$*"
  printf '\033[1;31m  Install stopped. Copy the last 30 lines above and send them for help.\033[0m\n'
  printf '  Full log: %s\n' "$LOG"
  exit 1
}
trap 'die "Unexpected error at line $LINENO (command: $BASH_COMMAND)"' ERR

[ "$(id -u)" -eq 0 ] || die "Run as root (log in as root, or use: sudo bash deploy/install.sh)"
[ -f "$SRC_DIR/package.json" ] && [ -d "$SRC_DIR/supabase/migrations" ] || die "Project files not found next to deploy/ ($SRC_DIR)"

. /etc/os-release
case "${ID:-}${ID_LIKE:-}" in
  *rhel*|*fedora*|*centos*|*almalinux*|*rocky*) FAMILY=rhel ;;
  *debian*|*ubuntu*) FAMILY=debian ;;
  *) die "Unsupported OS: ${PRETTY_NAME:-unknown}" ;;
esac
info "OS: ${PRETTY_NAME}  ($FAMILY)  RAM: $(free -m | awk '/Mem:/{print $2}') MB  CPU: $(nproc)"

# ---------------------------------------------------------------------
say "Swap memory (2 GB) so the small server does not run out of RAM"
if swapon --show | grep -q .; then
  info "Swap already exists: $(swapon --show --noheadings | awk '{print $1, $3}' | tr '\n' ' ')"
else
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap defaults 0 0' >> /etc/fstab
  if command -v restorecon >/dev/null; then restorecon /swapfile 2>/dev/null || true; fi
  info "Swap created."
fi
sysctl -q -w vm.swappiness=20 || true
grep -q '^vm.swappiness' /etc/sysctl.conf 2>/dev/null || echo 'vm.swappiness=20' >> /etc/sysctl.conf

# ---------------------------------------------------------------------
say "Basic tools"
if [ "$FAMILY" = rhel ]; then
  dnf -y -q install curl tar openssl ca-certificates >/dev/null
else
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq curl tar openssl ca-certificates >/dev/null
fi

# ---------------------------------------------------------------------
say "Docker"
if ! command -v docker >/dev/null; then
  if [ "$FAMILY" = rhel ]; then
    curl -fsSL -m 60 https://download.docker.com/linux/rhel/docker-ce.repo -o /etc/yum.repos.d/docker-ce.repo \
      || die "Could not reach download.docker.com"
    dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin \
      || die "Docker install failed (see messages above)"
  else
    apt-get install -y -qq docker.io >/dev/null || die "Docker install failed"
    apt-get install -y -qq docker-compose-v2 >/dev/null 2>&1 || apt-get install -y -qq docker-compose-plugin >/dev/null 2>&1 || true
  fi
fi
mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ]; then
  cat > /etc/docker/daemon.json <<'JSON'
{
  "registry-mirrors": ["https://docker.arvancloud.ir", "https://focker.ir", "https://hub.hamdocker.ir"],
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
JSON
  info "Iranian Docker Hub mirrors configured."
fi
systemctl enable --now docker >/dev/null 2>&1 || systemctl restart docker
systemctl restart docker
if ! docker compose version >/dev/null 2>&1; then
  warn "docker compose plugin missing; downloading it from GitHub"
  mkdir -p /usr/local/lib/docker/cli-plugins
  curl -fsSL -m 300 "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-$(uname -m)" \
    -o /usr/local/lib/docker/cli-plugins/docker-compose || die "Could not download docker compose"
  chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
fi
info "$(docker --version)"
info "$(docker compose version)"

# ---------------------------------------------------------------------
say "Folders and secret keys"
mkdir -p "$APP_DIR"/{volumes/db/data,volumes/storage,functions,migrations,www,backups}
cd "$APP_DIR"

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
make_jwt() { # role secret
  local iat exp h p s
  iat=$(date +%s); exp=$((iat + 10*365*24*3600))
  h=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  p=$(printf '{"role":"%s","iss":"supabase","iat":%d,"exp":%d}' "$1" "$iat" "$exp" | b64url)
  s=$(printf '%s.%s' "$h" "$p" | openssl dgst -sha256 -hmac "$2" -binary | b64url)
  printf '%s.%s.%s' "$h" "$p" "$s"
}

detect_ip() {
  local ip
  ip=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src"){print $(i+1); exit}}')
  [ -n "$ip" ] || ip=$(hostname -I 2>/dev/null | awk '{print $1}')
  printf '%s' "$ip"
}

if [ ! -f .env ]; then
  JWT_SECRET=$(openssl rand -hex 32)
  URL_VALUE="${PUBLIC_URL:-http://$(detect_ip)}"
  umask 077
  cat > .env <<ENV
# Nojavan Shokoofa server secrets — keep private, never share or commit.
PUBLIC_URL=${URL_VALUE}
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=${JWT_SECRET}
JWT_EXP=3600
ANON_KEY=$(make_jwt anon "$JWT_SECRET")
SERVICE_ROLE_KEY=$(make_jwt service_role "$JWT_SECRET")
OTP_PEPPER=$(openssl rand -hex 32)
AUTH_EMAIL_DOMAIN=users.nojavan-shokoofa.invalid
# SMS for password recovery (optional, Melipayamak):
MELIPAYAMAK_USERNAME=
MELIPAYAMAK_API_KEY=
MELIPAYAMAK_BODY_ID=
ENV
  umask 022
  info "New secrets created in $APP_DIR/.env"
else
  info "Keeping existing secrets ($APP_DIR/.env)"
  if [ -n "${PUBLIC_URL:-}" ]; then sed -i "s#^PUBLIC_URL=.*#PUBLIC_URL=${PUBLIC_URL}#" .env; fi
fi
chmod 600 .env
set -a; . ./.env; set +a
info "Address: $PUBLIC_URL"

# ---------------------------------------------------------------------
say "Database start-up scripts"
if [ ! -f volumes/db/roles.sql ]; then
  cat > volumes/db/roles.sql <<'SQL'
-- set passwords for the internal Supabase roles (runs once, on first start)
\set pgpass `echo "$POSTGRES_PASSWORD"`
ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';
SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pgbouncer') AS has_pgbouncer \gset
\if :has_pgbouncer
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
\endif
SQL
fi
if [ ! -f volumes/db/jwt.sql ]; then
  cat > volumes/db/jwt.sql <<'SQL'
\set jwt_secret `echo "$JWT_SECRET"`
\set jwt_exp `echo "$JWT_EXP"`
ALTER DATABASE postgres SET "app.settings.jwt_secret" TO :'jwt_secret';
ALTER DATABASE postgres SET "app.settings.jwt_exp" TO :'jwt_exp';
SQL
fi

# ---------------------------------------------------------------------
say "Downloading program images (first time can take 10-30 minutes)"
OFFICIAL=""
for u in https://raw.githubusercontent.com/supabase/supabase/master/docker/docker-compose.yml \
         https://github.com/supabase/supabase/raw/master/docker/docker-compose.yml; do
  OFFICIAL=$(curl -fsSL -m 30 "$u" 2>/dev/null || true)
  [ -n "$OFFICIAL" ] && break
done
tag_of() { # repo default
  local t
  t=$(printf '%s' "$OFFICIAL" | grep -oE "$1:[A-Za-z0-9._-]+" | head -1 | cut -d: -f2 || true)
  printf '%s' "${t:-$2}"
}
PG_TAG=$(tag_of supabase/postgres 15.8.1.085)
AUTH_TAG=$(tag_of supabase/gotrue v2.180.0)
REST_TAG=$(tag_of postgrest/postgrest v12.2.12)
STORAGE_TAG=$(tag_of supabase/storage-api v1.25.7)
FN_TAG=$(tag_of supabase/edge-runtime v1.69.6)
if [ -n "$OFFICIAL" ]; then info "Using current Supabase versions from GitHub."; else warn "GitHub file not reachable; using built-in versions."; fi
info "postgres $PG_TAG | auth $AUTH_TAG | rest $REST_TAG | storage $STORAGE_TAG | functions $FN_TAG"

have_image() { docker image inspect "$1" >/dev/null 2>&1; }
pull_any() { # alias candidates...
  local alias=$1; shift
  if have_image "$alias" && [ "${FORCE_PULL:-0}" != 1 ]; then info "$alias already present"; return 0; fi
  local img
  for img in "$@"; do
    info "trying $img"
    if timeout 1800 docker pull -q "$img" >/dev/null 2>&1; then
      docker tag "$img" "$alias"
      info "OK  $img"
      return 0
    fi
  done
  have_image "$alias" && { warn "Could not update $alias; keeping the old one"; return 0; }
  die "Could not download $alias from any source: $*"
}
# never switch the database image once data exists
if [ -f volumes/db/data/PG_VERSION ] && have_image nojavan/db:current; then
  info "Database already initialised; keeping its image"
else
  pull_any nojavan/db:current public.ecr.aws/supabase/postgres:"$PG_TAG" supabase/postgres:"$PG_TAG"
fi
pull_any nojavan/auth:current      public.ecr.aws/supabase/gotrue:"$AUTH_TAG" supabase/gotrue:"$AUTH_TAG"
pull_any nojavan/rest:current      postgrest/postgrest:"$REST_TAG" public.ecr.aws/supabase/postgrest:"$REST_TAG"
pull_any nojavan/storage:current   public.ecr.aws/supabase/storage-api:"$STORAGE_TAG" supabase/storage-api:"$STORAGE_TAG"
pull_any nojavan/functions:current public.ecr.aws/supabase/edge-runtime:"$FN_TAG" supabase/edge-runtime:"$FN_TAG"
pull_any nojavan/gateway:current   public.ecr.aws/docker/library/nginx:1.27-alpine nginx:1.27-alpine nginx:alpine
[ "${SKIP_BUILD:-0}" = 1 ] || pull_any nojavan/node:current public.ecr.aws/docker/library/node:22-alpine node:22-alpine node:lts-alpine

# ---------------------------------------------------------------------
say "Copying program files"
cp "$SRC_DIR/deploy/docker-compose.yml" "$APP_DIR/docker-compose.yml"
cp "$SRC_DIR/deploy/nginx.conf" "$APP_DIR/nginx.conf"
rm -rf "$APP_DIR/migrations" && mkdir -p "$APP_DIR/migrations"
cp "$SRC_DIR"/supabase/migrations/*.sql "$APP_DIR/migrations/"
rm -rf "$APP_DIR/functions" && mkdir -p "$APP_DIR/functions/main"
for d in "$SRC_DIR"/supabase/functions/*/; do
  [ -n "$(ls -A "$d" 2>/dev/null)" ] && cp -r "$d" "$APP_DIR/functions/"
done
cp "$SRC_DIR/deploy/functions-main/index.ts" "$APP_DIR/functions/main/index.ts"
install -m 755 "$SRC_DIR/deploy/create-admin.sh" /usr/local/bin/nojavan-create-admin
install -m 755 "$SRC_DIR/deploy/backup.sh" /usr/local/bin/nojavan-backup
dc() { docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" "$@"; }

# ---------------------------------------------------------------------
say "Starting the database"
dc up -d db
for i in $(seq 1 90); do
  st=$(docker inspect -f '{{.State.Health.Status}}' "$(dc ps -q db)" 2>/dev/null || echo starting)
  [ "$st" = healthy ] && break
  sleep 4
  [ "$i" = 90 ] && { dc logs --tail 40 db; die "Database did not become ready"; }
done
info "Database is ready."

psql_admin() { dc exec -T db psql -v ON_ERROR_STOP=1 -q -h localhost -U supabase_admin -d postgres "$@"; }

# ---------------------------------------------------------------------
say "Starting login, data and file services"
dc up -d auth rest storage
for i in $(seq 1 120); do
  ok=$(psql_admin -tA -c "select (to_regclass('auth.users') is not null and to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null)::int" 2>/dev/null || echo 0)
  [ "$ok" = 1 ] && break
  sleep 5
  [ "$i" = 120 ] && { dc logs --tail 30 auth storage; die "Login/file services did not finish their setup"; }
done
info "Services ready."

# ---------------------------------------------------------------------
say "Creating program tables and access rules"
for f in "$APP_DIR"/migrations/*.sql; do
  info "$(basename "$f")"
  psql_admin -f "/nojavan-migrations/$(basename "$f")" >/dev/null
done
dc restart rest >/dev/null   # reload the API schema
info "Database is up to date."

# ---------------------------------------------------------------------
if [ "${SKIP_BUILD:-0}" = 1 ] && [ -f "$APP_DIR/www/index.html" ]; then
  say "Building the web app — skipped (SKIP_BUILD=1)"
else
  say "Building the web app (5-15 minutes on a small server)"
  mkdir -p "$APP_DIR/build-src"
  # copy source, keep node_modules from the previous build for speed
  find "$APP_DIR/build-src" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
  tar -C "$SRC_DIR" --exclude=node_modules --exclude=dist --exclude=.git -cf - . | tar -C "$APP_DIR/build-src" -xf -
  cat > "$APP_DIR/build-src/.env.production.local" <<ENV
VITE_SUPABASE_URL=${PUBLIC_URL}
VITE_SUPABASE_ANON_KEY=${ANON_KEY}
VITE_AUTH_EMAIL_DOMAIN=${AUTH_EMAIL_DOMAIN}
VITE_DEMO_MODE=false
ENV
  docker run --rm --memory=1400m \
    -v "$APP_DIR/build-src:/app:z" -w /app \
    -e NODE_OPTIONS=--max-old-space-size=1024 -e npm_config_fund=false -e npm_config_audit=false \
    -e npm_config_update_notifier=false -e CI=true \
    nojavan/node:current sh -c "npm install --no-audit --no-fund --loglevel=error && npm run build" \
    || die "Web app build failed"
  [ -f "$APP_DIR/build-src/dist/index.html" ] || die "Build finished without dist/index.html"
  find "$APP_DIR/www" -mindepth 1 -delete
  cp -r "$APP_DIR/build-src/dist/." "$APP_DIR/www/"
  info "Web app built."
fi

# ---------------------------------------------------------------------
say "Starting functions and the web gateway"
dc up -d functions gateway
dc up -d --remove-orphans
sleep 5
check() { # name url expected-regex
  local code
  code=$(curl -s -o /dev/null -m 15 -w '%{http_code}' -H "apikey: $ANON_KEY" "$2" || echo 000)
  if printf '%s' "$code" | grep -qE "$3"; then info "OK   $1 ($code)"; else warn "FAIL $1 ($code)"; FAILED=1; fi
}
FAILED=0
for i in 1 2 3 4 5 6; do
  FAILED=0
  check "web app"   http://127.0.0.1/                '^200$' >/dev/null
  check "login"     http://127.0.0.1/auth/v1/health  '^200$' >/dev/null
  check "data API"  http://127.0.0.1/rest/v1/        '^(200|401|404)$' >/dev/null
  [ "$FAILED" = 0 ] && break
  sleep 10
done
check "web app"   http://127.0.0.1/                '^200$'
check "login"     http://127.0.0.1/auth/v1/health  '^200$'
check "data API"  http://127.0.0.1/rest/v1/        '^(200|401|404)$'
check "files"     http://127.0.0.1/storage/v1/status '^(200|401|404)$'
check "functions" http://127.0.0.1/functions/v1/main '^(404)$'

# ---------------------------------------------------------------------
say "Daily database backup (03:30, last 14 days kept)"
cat > /etc/systemd/system/nojavan-backup.service <<'UNIT'
[Unit]
Description=Nojavan Shokoofa database backup
[Service]
Type=oneshot
ExecStart=/usr/local/bin/nojavan-backup
UNIT
cat > /etc/systemd/system/nojavan-backup.timer <<'UNIT'
[Unit]
Description=Daily Nojavan Shokoofa database backup
[Timer]
OnCalendar=*-*-* 03:30:00
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now nojavan-backup.timer >/dev/null 2>&1 || warn "Backup timer could not be enabled"

# ---------------------------------------------------------------------
if command -v firewall-cmd >/dev/null && systemctl is-active -q firewalld; then
  firewall-cmd -q --permanent --add-service=http || true
  firewall-cmd -q --reload || true
fi

printf '\n\033[1;32m=================================================================\033[0m\n'
if [ "$FAILED" = 0 ]; then
  printf '\033[1;32m  DONE. Open the app:  %s\033[0m\n' "$PUBLIC_URL"
else
  printf '\033[1;33m  Installed, but some checks failed (marked FAIL above).\033[0m\n'
  printf '  Send the lines above for help. The app may still be starting: %s\n' "$PUBLIC_URL"
fi
printf '  Next step — create the first system admin:   nojavan-create-admin\n'
printf '  Secrets file (keep private):                 %s/.env\n' "$APP_DIR"
printf '  Install log:                                 %s\n' "$LOG"
printf '\033[1;32m=================================================================\033[0m\n'
