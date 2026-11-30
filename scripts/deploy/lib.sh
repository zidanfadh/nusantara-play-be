#!/usr/bin/env bash
# Shared helpers for scripts/deploy/*.sh (Phase 31). Sourced, never run directly.
#
# Settings come from /etc/nusantara/deploy.env (no secrets; template deploy/deploy.env.example), then from the
# environment, then the defaults below. Secrets stay in API_ENV_FILE and never appear on a command line or in
# a log line: database credentials reach the PostgreSQL client container through a temporary --env-file.

set -euo pipefail

NP_DEPLOY_ENV="${NP_DEPLOY_ENV:-/etc/nusantara/deploy.env}"
# KEY=value lines; a trailing "  # comment" and surrounding quotes are removed. A variable that is already
# set in the environment wins (HEALTH_TIMEOUT=30 scripts/deploy/deploy.sh ...). The file is parsed, not
# executed, so nothing in it can run commands.
if [[ -r "$NP_DEPLOY_ENV" ]]; then
  while IFS= read -r _line || [[ -n "$_line" ]]; do
    [[ "$_line" =~ ^[[:space:]]*([A-Z_][A-Z0-9_]*)=(.*)$ ]] || continue
    _key="${BASH_REMATCH[1]}"; _val="${BASH_REMATCH[2]}"
    [[ -n "${!_key+x}" ]] && continue
    _val="$(sed -E 's/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//' <<<"$_val")"
    [[ "$_val" =~ ^\"(.*)\"$ || "$_val" =~ ^\'(.*)\'$ ]] && _val="${BASH_REMATCH[1]}"
    export "$_key=$_val"
  done < "$NP_DEPLOY_ENV"
  unset _line _key _val
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${APP_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
COMPOSE_FILE="${COMPOSE_FILE:-$APP_DIR/docker-compose.prod.yml}"
API_ENV_FILE="${API_ENV_FILE:-/etc/nusantara/api.env}"
DB_ENV_FILE="${DB_ENV_FILE:-/etc/nusantara/db.env}"
DB_MODE="${DB_MODE:-external}"              # external (Supabase / hosted) | selfhosted (compose profile)
STATE_DIR="${STATE_DIR:-/var/lib/nusantara}" # current / previous image tags
BACKUP_DIR="${BACKUP_DIR:-/var/backups/nusantara}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
BACKUP_SCHEMAS="${BACKUP_SCHEMAS:-public}"
BACKUP_GPG_RECIPIENT="${BACKUP_GPG_RECIPIENT:-}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${API_HOST_PORT:-3000}/api/health}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-120}"
PG_PROBE_IMAGE="${PG_PROBE_IMAGE:-postgres:17-alpine}" # any recent psql, only to read the server version
DOCKER_NETWORK="${DOCKER_NETWORK:-nusantara-backend}"
LOCK_FILE="${LOCK_FILE:-/var/lock/nusantara-deploy.lock}"
DRY_RUN="${DRY_RUN:-0}"

export API_ENV_FILE DB_ENV_FILE

log()  { printf '%s [%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "${NP_SCRIPT:-deploy}" "$*" >&2; }
warn() { log "WARNING: $*"; }
die()  { log "ERROR: $1"; exit "${2:-1}"; }

# Runs a command that CHANGES something; in dry-run mode only prints it.
run() {
  if [[ "$DRY_RUN" == "1" ]]; then
    log "[dry-run] $*"
  else
    log "+ $*"
    "$@"
  fi
}

need() { command -v "$1" >/dev/null 2>&1 || die "'$1' is not installed"; }

compose() {
  local profiles=()
  [[ "$DB_MODE" == "selfhosted" ]] && profiles=(--profile selfhosted-db)
  docker compose -f "$COMPOSE_FILE" "${profiles[@]}" "$@"
}

require_env_file() {
  [[ -r "$API_ENV_FILE" ]] || die "API env file $API_ENV_FILE is missing or unreadable"
  local mode
  mode="$(stat -c '%a' "$API_ENV_FILE" 2>/dev/null || echo '?')"
  case "$mode" in
    600|640|400|440) ;;
    *) warn "$API_ENV_FILE has mode $mode; expected 640 (chmod 640, owner root:deploy)" ;;
  esac
}

# Exclusive lock so two deploys / backups never overlap.
take_lock() {
  local dir; dir="$(dirname "$LOCK_FILE")"
  [[ -w "$dir" ]] || LOCK_FILE="${STATE_DIR}/deploy.lock"
  mkdir -p "$(dirname "$LOCK_FILE")"
  exec 9>"$LOCK_FILE"
  if command -v flock >/dev/null 2>&1; then
    flock -n 9 || die "another deploy or backup is running (lock $LOCK_FILE)"
  fi
}

# ---- Database access -----------------------------------------------------------------------------------
# db_env_file [SRC]: writes a temporary env file (mode 600) with ONLY the DATABASE_* lines of SRC (default: the
# API's) and stores its path in NP_DB_ENV. Call it directly (not inside $(...)) so cleanup_db_env can remove it;
# cleanup_db_env removes every file created this way.
NP_DB_ENV=""
_np_db_env_files=()
db_env_file() {
  local src="${1:-$API_ENV_FILE}" tmp
  tmp="$(umask 077; mktemp "${TMPDIR:-/tmp}/np-db-env.XXXXXX")"
  _np_db_env_files+=("$tmp")
  grep -E '^(DATABASE_(URL|HOST|PORT|USER|PASSWORD|NAME|SSL))=' "$src" > "$tmp" || true
  [[ -s "$tmp" ]] || die "no DATABASE_* settings in $src"
  # shellcheck disable=SC2034 # read by the scripts that source this file
  NP_DB_ENV="$tmp"
}
cleanup_db_env() {
  local f
  for f in "${_np_db_env_files[@]}"; do [[ -f "$f" ]] && rm -f "$f"; done
  _np_db_env_files=()
  return 0
}

# Shell snippet run INSIDE the client container: DATABASE_* -> libpq settings, then the given command
# with "$NP_DB" as the connection string. The password goes through PGPASSWORD, never argv.
# shellcheck disable=SC2016
PG_ENV_SNIPPET='
set -eu
if [ -n "${DATABASE_URL:-}" ]; then
  NP_DB="$DATABASE_URL"
else
  export PGPASSWORD="${DATABASE_PASSWORD:-}"
  NP_DB="host=${DATABASE_HOST:-localhost} port=${DATABASE_PORT:-5432} user=${DATABASE_USER:-postgres} dbname=${DATABASE_NAME:-nusantara_play}"
fi
if [ "${DATABASE_SSL:-false}" = "true" ]; then export PGSSLMODE="${PGSSLMODE:-require}"; fi
export PGCONNECT_TIMEOUT=10 PGAPPNAME=nusantara-deploy
export NP_DB
'

docker_network_args() {
  if docker network inspect "$DOCKER_NETWORK" >/dev/null 2>&1; then
    printf -- '--network\n%s\n' "$DOCKER_NETWORK"
  fi
}

# pg_client <image> <env-file> <sh command using "$NP_DB">  (stdin/stdout are passed through)
# Extra container env vars: set the array PG_EXTRA_ENV=(NAME=value ...) before calling.
PG_EXTRA_ENV=()
pg_client() {
  local image="$1" envf="$2" cmd="$3"
  local net=() extra=() kv
  mapfile -t net < <(docker_network_args)
  for kv in "${PG_EXTRA_ENV[@]}"; do extra+=(-e "$kv"); done
  docker run --rm -i "${net[@]}" --env-file "$envf" "${extra[@]}" \
    --entrypoint sh "$image" -c "${PG_ENV_SNIPPET}
${cmd}"
}

# Read-only psql (SQL on stdin, tab-separated rows on stdout): every statement runs in a read-only
# transaction (default_transaction_read_only=on), so nothing can be changed by accident.
pg_readonly() {
  local image="$1" envf="$2" sql="$3"
  PG_EXTRA_ENV=("PGOPTIONS=-c default_transaction_read_only=on")
  printf '%s\n' "$sql" | pg_client "$image" "$envf" \
    'psql -X -q -v ON_ERROR_STOP=1 -d "$NP_DB" -At -F "	" -f -'
  local rc=$?
  PG_EXTRA_ENV=()
  return $rc
}

# Major version of the server (e.g. 15), read with a recent psql.
pg_server_major() {
  local envf="$1" num
  num="$(pg_readonly "$PG_PROBE_IMAGE" "$envf" "SHOW server_version_num" | tr -d '[:space:]')"
  [[ "$num" =~ ^[0-9]+$ ]] || die "could not read the database server version"
  printf '%s\n' "$((num / 10000))"
}

# Client image matching the server's major version (pg_dump must not be older than the server).
pg_image_for() { printf 'postgres:%s-alpine\n' "$(pg_server_major "$1")"; }

# ---- Image tags -------------------------------------------------------------------------------------
state_get() { [[ -r "$STATE_DIR/$1" ]] && cat "$STATE_DIR/$1" || true; }
state_set() {
  if [[ "$DRY_RUN" == "1" ]]; then log "[dry-run] $1 := $2"; return; fi
  mkdir -p "$STATE_DIR"; printf '%s\n' "$2" > "$STATE_DIR/$1.tmp"; mv "$STATE_DIR/$1.tmp" "$STATE_DIR/$1"
}

# Polls HEALTH_URL until it answers 200 with "status":"ok" or HEALTH_TIMEOUT seconds pass.
wait_healthy() {
  local deadline=$((SECONDS + HEALTH_TIMEOUT)) body
  while (( SECONDS < deadline )); do
    if body="$(curl -fsS --max-time 5 "$HEALTH_URL" 2>/dev/null)" && [[ "$body" == *'"status":"ok"'* ]]; then
      log "healthy: $body"
      return 0
    fi
    sleep 3
  done
  return 1
}
