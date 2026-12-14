#!/usr/bin/env bash
# Create (or reset) the first "system admin" account of Nojavan Shokoofa.
# Usage: nojavan-create-admin
set -Eeuo pipefail
APP_DIR=/opt/nojavan
[ "$(id -u)" -eq 0 ] || { echo "Run as root"; exit 1; }
[ -f "$APP_DIR/.env" ] || { echo "Server is not installed yet ($APP_DIR/.env missing)"; exit 1; }
set -a; . "$APP_DIR/.env"; set +a
dc() { docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" "$@"; }

to_en() { printf '%s' "$1" | sed 's/۰/0/g;s/۱/1/g;s/۲/2/g;s/۳/3/g;s/۴/4/g;s/۵/5/g;s/۶/6/g;s/۷/7/g;s/۸/8/g;s/۹/9/g;s/٠/0/g;s/١/1/g;s/٢/2/g;s/٣/3/g;s/٤/4/g;s/٥/5/g;s/٦/6/g;s/٧/7/g;s/٨/8/g;s/٩/9/g' | tr -d ' -'; }
valid_nid() {
  local c=$1 s=0 i r
  [[ $c =~ ^[0-9]{10}$ ]] || return 1
  [[ $c =~ ^(.)\1{9}$ ]] && return 1
  for i in 0 1 2 3 4 5 6 7 8; do s=$((s + ${c:$i:1} * (10 - i))); done
  r=$((s % 11)); [ $r -lt 2 ] || r=$((11 - r))
  [ "$r" -eq "${c:9:1}" ]
}
json_str() { # escape for JSON string
  local v=${1//\\/\\\\}; v=${v//\"/\\\"}; printf '"%s"' "$v"
}

echo "=== Create the first system admin (Modir-e Fanni) ==="
while :; do
  read -rp "National ID (10 digits): " NID; NID=$(to_en "$NID")
  valid_nid "$NID" && break
  echo "  Not a valid national ID, try again."
done
read -rp "Full name (Enter = 'مدیر فنی سامانه'): " NAME
NAME=${NAME:-مدیر فنی سامانه}
while :; do
  read -rp "Mobile (09xxxxxxxxx): " PHONE; PHONE=$(to_en "$PHONE")
  [[ $PHONE =~ ^09[0-9]{9}$ ]] && break
  echo "  Must look like 09123456789."
done
while :; do
  read -rsp "Password (min 8 chars, letters+digits; nothing is shown while typing): " PASS; echo
  read -rsp "Repeat password: " PASS2; echo
  [ "$PASS" = "$PASS2" ] || { echo "  Passwords do not match."; continue; }
  [ ${#PASS} -ge 8 ] || { echo "  Too short."; continue; }
  [[ $PASS =~ [A-Za-z] && $PASS =~ [0-9] ]] || { echo "  Use both letters and digits."; continue; }
  [[ $PASS =~ [[:cntrl:]] ]] && { echo "  Invalid characters."; continue; }
  break
done

EMAIL="${NID}@${AUTH_EMAIL_DOMAIN}"
API=http://127.0.0.1/auth/v1
H=(-H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json")

psql_admin() { dc exec -T db psql -v ON_ERROR_STOP=1 -qtA -h localhost -U supabase_admin -d postgres "$@"; }

AUTH_ID=$(psql_admin -c "select id from auth.users where email = '${EMAIL}'" | tr -d '[:space:]')
BODY="{\"email\":$(json_str "$EMAIL"),\"password\":$(json_str "$PASS"),\"email_confirm\":true}"
if [ -z "$AUTH_ID" ]; then
  RES=$(curl -s -m 30 -X POST "$API/admin/users" "${H[@]}" -d "$BODY")
  AUTH_ID=$(printf '%s' "$RES" | grep -oE '"id":"[0-9a-f-]{36}"' | head -1 | cut -d'"' -f4 || true)
  [ -n "$AUTH_ID" ] || { echo "Could not create the login account. Server answer:"; echo "$RES"; exit 1; }
  echo "Login account created."
else
  RES=$(curl -s -m 30 -X PUT "$API/admin/users/$AUTH_ID" "${H[@]}" -d "$BODY")
  printf '%s' "$RES" | grep -q "\"id\":\"$AUTH_ID\"" || { echo "Could not reset the password. Server answer:"; echo "$RES"; exit 1; }
  echo "Login account already existed; password was reset."
fi

psql_admin -v nid="$NID" -v name="$NAME" -v phone="$PHONE" -v auth="$AUTH_ID" <<'SQL' >/dev/null
insert into public.app_users (id, auth_id, role, full_name, national_id, phone, status, must_change_password)
values ('user_admin_' || :'nid', :'auth'::uuid, 'system_admin', :'name', :'nid', :'phone', 'active', false)
on conflict (national_id) do update
  set auth_id = excluded.auth_id, role = 'system_admin', full_name = excluded.full_name,
      phone = excluded.phone, status = 'active', updated_at = now();
SQL

echo
echo "DONE. Open ${PUBLIC_URL} , choose «مدیر فنی سامانه» and log in with national ID ${NID} and your password."
