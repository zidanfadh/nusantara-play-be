#!/usr/bin/env bash
# migrate-check.sh (Phase 31): shows the database schema state and the pending migrations, READ-ONLY.
#
#   scripts/deploy/migrate-check.sh --image nusantara-api:<tag> [--env-file FILE] [--schema-only]
#
# Every query runs with default_transaction_read_only=on; nothing is created or changed (the TypeORM CLI is NOT
# used here, because "migration:show" creates the migrations table when it is missing).
#
# Exit codes: 0 = safe to migrate (pending migrations are listed, possibly none)
#             2 = STOP: the database is not at the expected baseline (no migrations table, or a baseline
#                 migration missing) -> a person compares the schema first (RUNBOOK A.4)
#             1 = error (cannot connect, ...)
NP_SCRIPT=migrate-check
# shellcheck source=lib.sh
. "$(dirname "$0")/lib.sh"

# Newest migration the production database is expected to have (Phase 01 baseline, written before Phase 01).
BASELINE_MIGRATION="${BASELINE_MIGRATION:-EnableRlsOnPublicTables1776051967117}"
IMAGE=""
ENV_FILE="$API_ENV_FILE"
SCHEMA_ONLY=0   # --schema-only: print the schema state and the recorded migrations, no image needed

usage() { sed -n '2,13p' "$0"; exit "${1:-0}"; }
while [[ $# -gt 0 ]]; do
  case "$1" in
    --image) IMAGE="$2"; shift 2 ;;
    --env-file) ENV_FILE="$2"; shift 2 ;;
    --baseline) BASELINE_MIGRATION="$2"; shift 2 ;;
    --schema-only) SCHEMA_ONLY=1; shift ;;
    -h|--help) usage 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done
[[ -n "$IMAGE" ]] || IMAGE="nusantara-api:$(state_get current)"
[[ "$IMAGE" != "nusantara-api:" || "$SCHEMA_ONLY" == 1 ]] || die "--image is required (no current deployment recorded)"
need docker

trap cleanup_db_env EXIT
db_env_file "$ENV_FILE"; envf="$NP_DB_ENV"

pg_image="$(pg_image_for "$envf")"
log "database client image: $pg_image"

echo "== Schema state (read-only) =="
state="$(pg_readonly "$pg_image" "$envf" "$(cat "$SCRIPT_DIR/sql/schema-state.sql")")"
printf '%s\n' "$state" | sed 's/^/  /'

if (( SCHEMA_ONLY )); then
  if grep -q $'^migrations_table	present$' <<<"$state"; then
    echo; echo "== Migrations recorded in the database =="
    pg_readonly "$pg_image" "$envf" "SELECT name FROM migrations ORDER BY timestamp, id" | sed 's/^/  /'
  fi
  echo; echo "(--schema-only: pending migrations not computed; they need the image)"
  exit 0
fi

# Migrations shipped in the image: dist/migrations/<timestamp>-<Name>.js -> TypeORM name <Name><timestamp>.
mapfile -t shipped < <(docker run --rm --entrypoint sh "$IMAGE" -c 'ls /app/dist/migrations/' \
  | sed -n 's/^\([0-9]\{13\}\)-\(.*\)\.js$/\2\1/p')
(( ${#shipped[@]} > 0 )) || die "no migrations found in $IMAGE"

if ! grep -q $'^migrations_table\tpresent$' <<<"$state"; then
  echo
  echo "STOP: the database has no 'migrations' table. It was not built from these migrations, so the"
  echo "pending ones cannot be identified safely. Compare the schema by hand first (RUNBOOK A.4)."
  exit 2
fi

mapfile -t applied < <(pg_readonly "$pg_image" "$envf" "SELECT name FROM migrations ORDER BY timestamp, id")

echo
echo "== Migrations recorded in the database (${#applied[@]}) =="
printf '  %s\n' "${applied[@]}"

declare -A is_applied=()
for m in "${applied[@]}"; do is_applied["$m"]=1; done
declare -A is_shipped=()
for m in "${shipped[@]}"; do is_shipped["$m"]=1; done

status=0
baseline_ts="${BASELINE_MIGRATION: -13}"
missing_base=()
pending=()
for m in "${shipped[@]}"; do
  [[ -n "${is_applied[$m]:-}" ]] && continue
  if (( 10#${m: -13} <= 10#$baseline_ts )); then missing_base+=("$m"); else pending+=("$m"); fi
done
unknown=()
for m in "${applied[@]}"; do [[ -n "${is_shipped[$m]:-}" ]] || unknown+=("$m"); done

echo
echo "== Pending migrations in $IMAGE (${#pending[@]}), run in this order =="
if (( ${#pending[@]} )); then printf '  %s\n' "${pending[@]}"; else echo "  (none)"; fi

if (( ${#unknown[@]} )); then
  echo
  echo "NOTE: recorded in the database but not in this image (someone ran other migrations):"
  printf '  %s\n' "${unknown[@]}"
fi

if (( ${#missing_base[@]} )); then
  echo
  echo "STOP: baseline migrations (<= $BASELINE_MIGRATION) are NOT recorded in the database:"
  printf '  %s\n' "${missing_base[@]}"
  echo "TypeORM would run them now and they are not written for an existing database. Compare first (RUNBOOK A.4)."
  status=2
fi

if grep -q $'^needs_table .*\tMISSING$' <<<"$state"; then
  echo "STOP: a table the migrations depend on is missing (see 'needs_table' above)."
  status=2
fi
if grep -q $'^uuid_generate_v4()\tMISSING' <<<"$state"; then
  echo "STOP: uuid_generate_v4() is missing: CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\"; first (RUNBOOK A.4)."
  status=2
fi

(( status == 0 )) && echo && echo "OK: the database is at a known state; the pending migrations above may run."
exit "$status"
