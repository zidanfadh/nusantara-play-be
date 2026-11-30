#!/usr/bin/env bash
# smoke.sh (Phase 31): checks a running API from the outside with curl. Read-only by default.
#
#   scripts/deploy/smoke.sh [--base https://api.nusantaralegacy.org] [--origin https://nusantaralegacy.org]
#                           [--insecure] [--with-account]
#
# Read-only checks (safe on production): health with database, JWKS (self-hosted login enabled), public PROT,
# landing stats, daerah, events without private user fields, CORS for the frontend origin, CSRF refusal, generic
# 401 for a wrong login, 401 without a token.
# --with-account (REHEARSAL / staging only: it creates a user): register -> login -> /users/me -> refresh ->
# logout with a random example.test address.
# Exit 0 = every check passed; 1 = at least one failed (each failure is printed).
set -euo pipefail
BASE="http://127.0.0.1:3000"
ORIGIN="https://nusantaralegacy.org"
INSECURE=()
WITH_ACCOUNT=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --base) BASE="${2%/}"; shift 2 ;;
    --origin) ORIGIN="$2"; shift 2 ;;
    --insecure) INSECURE=(-k); shift ;;
    --with-account) WITH_ACCOUNT=1; shift ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
command -v curl >/dev/null || { echo "curl missing" >&2; exit 2; }
API="$BASE/api"
pass=0; fail=0
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

ok()  { pass=$((pass + 1)); printf '  PASS  %s\n' "$1"; }
bad() { fail=$((fail + 1)); printf '  FAIL  %s\n' "$1"; }
# req METHOD PATH [curl args...] -> sets $code, body in $tmp/body, headers in $tmp/headers
req() {
  local method="$1" path="$2"; shift 2
  code="$(curl -sS "${INSECURE[@]}" -o "$tmp/body" -D "$tmp/headers" -w '%{http_code}' --max-time 20 \
    -X "$method" "$API$path" "$@" || echo 000)"
}
has() { grep -q -- "$1" "$tmp/body"; }
header() { grep -i "^$1:" "$tmp/headers" | head -1 | cut -d: -f2- | tr -d '\r' | sed 's/^ *//'; }

echo "Smoke test of $API (origin $ORIGIN)"

req GET /health
[[ "$code" == 200 ]] && has '"status":"ok"' && has '"db":"ok"' && ok "health 200, database ok" || bad "health: $code $(head -c 200 "$tmp/body")"
[[ "$(header Cache-Control)" == *no-store* ]] && ok "health not cacheable" || bad "health Cache-Control: $(header Cache-Control)"

req GET /auth/jwks.json
[[ "$code" == 200 ]] && has '"kid"' && ok "JWKS published (self-hosted login enabled)" || bad "JWKS: $code (404 = JWT_* keys missing)"

req GET '/prot?status=ARSIP_NASIONAL&page=1&limit=1'
[[ "$code" == 200 ]] && ok "public PROT list" || bad "PROT list: $code"

req GET /stats/landing
[[ "$code" == 200 ]] && has 'totalProt' && ok "landing stats" || bad "stats/landing: $code"

req GET /daerah/provinces
[[ "$code" == 200 ]] && ok "daerah provinces" || bad "daerah/provinces: $code"

req GET /events
if [[ "$code" == 200 ]]; then
  has 'supabase_user_id' && bad "events expose supabase_user_id" || ok "events without private user fields"
else bad "events: $code"; fi

req OPTIONS /prot -H "Origin: $ORIGIN" -H 'Access-Control-Request-Method: GET'
[[ "$(header Access-Control-Allow-Origin)" == "$ORIGIN" ]] && ok "CORS allows $ORIGIN" \
  || bad "CORS: Access-Control-Allow-Origin='$(header Access-Control-Allow-Origin)' (FRONTEND_URLS?)"

req POST /auth/refresh -H 'X-Requested-With: nusantara-play'
[[ "$code" == 403 ]] && ok "refresh without Origin refused (CSRF)" || bad "refresh without Origin: $code (expected 403)"

req POST /auth/login -H 'Content-Type: application/json' \
  --data "{\"email\":\"smoke-$RANDOM$RANDOM@example.test\",\"password\":\"wrong password 123\"}"
[[ "$code" == 401 ]] && ok "wrong login answers the generic 401" || bad "wrong login: $code"

req GET /users/me
[[ "$code" == 401 ]] && ok "users/me without token 401" || bad "users/me without token: $code"

if (( WITH_ACCOUNT )); then
  email="smoke-$(date +%s)-$RANDOM@example.test"; pw="smoke passphrase $RANDOM$RANDOM"
  jar="$tmp/cookies"
  req POST /auth/register -H 'Content-Type: application/json' \
    --data "{\"email\":\"$email\",\"password\":\"$pw\",\"full_name\":\"Smoke Test\"}"
  [[ "$code" == 201 ]] && ok "register 201" || bad "register: $code"
  req POST /auth/login -H 'Content-Type: application/json' -c "$jar" --data "{\"email\":\"$email\",\"password\":\"$pw\"}"
  token="$(sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p' "$tmp/body")"
  [[ "$code" == 200 && -n "$token" ]] && ok "login 200 with access token" || bad "login: $code"
  req GET /users/me -H "Authorization: Bearer $token"
  [[ "$code" == 200 ]] && has '"emailVerified":false' && ok "users/me with the local token" || bad "users/me: $code"
  req POST /auth/refresh -b "$jar" -c "$jar" -H 'X-Requested-With: nusantara-play' -H "Origin: $ORIGIN"
  [[ "$code" == 200 ]] && has accessToken && ok "refresh with cookie + CSRF headers" || bad "refresh: $code (cookie path / FRONTEND_URLS?)"
  req POST /auth/logout -b "$jar" -H 'X-Requested-With: nusantara-play' -H "Origin: $ORIGIN"
  [[ "$code" == 204 ]] && ok "logout 204" || bad "logout: $code"
fi

echo "Result: $pass passed, $fail failed"
(( fail == 0 ))
