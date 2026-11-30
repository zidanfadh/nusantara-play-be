#!/usr/bin/env bash
# restore.sh (Phase 31): restores a backup.sh dump into a database and compares the row counts.
#
#   scripts/deploy/restore.sh --file <dump[.gpg]> --target-env <env file with DATABASE_* of the TARGET>
#                             [--clean] [--client-image postgres:NN-alpine] [--allow-production] [--yes]
#
# - The target database must exist. Without --clean it must have no tables in the public schema.
# - Refuses the database of API_ENV_FILE (production) unless --allow-production AND the operator types
#   "RESTORE PRODUCTION" (RUNBOOK E.3: stop the API and take a fresh backup first).
# - Checks the .sha256 file, decrypts .gpg (needs the private key in the operator's keyring), creates the
#   uuid-ossp extension if missing, runs pg_restore in ONE transaction (all or nothing), then compares the
#   row counts with <dump>.counts.tsv. Exit 0 = identical, 3 = counts differ, 1 = error.
NP_SCRIPT=restore
# shellcheck source=lib.sh
. "$(dirname "$0")/lib.sh"

FILE=""; TARGET_ENV=""; CLEAN=0; CLIENT_IMAGE=""; ALLOW_PROD=0; YES=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --file) FILE="$2"; shift 2 ;;
    --target-env) TARGET_ENV="$2"; shift 2 ;;
    --clean) CLEAN=1; shift ;;
    --client-image) CLIENT_IMAGE="$2"; shift 2 ;;
    --allow-production) ALLOW_PROD=1; shift ;;
    --yes) YES=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) sed -n '2,13p' "$0"; exit 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done
[[ -r "$FILE" ]] || die "--file: $FILE not readable"
[[ -r "$TARGET_ENV" ]] || die "--target-env: $TARGET_ENV not readable"
need docker

plain=""
trap 'cleanup_db_env; [[ -n "$plain" && "$plain" != "$FILE" && -f "$plain" ]] && rm -f "$plain"' EXIT
db_env_file "$TARGET_ENV"; target_envf="$NP_DB_ENV"

# Same database as production? Compare the connection settings, not the file names.
db_identity() { grep -E '^DATABASE_(URL|HOST|PORT|NAME)=' "$1" | sort | sha256sum | cut -c1-16; }
if [[ -r "$API_ENV_FILE" ]] && [[ "$(db_identity "$target_envf")" == "$(db_identity "$API_ENV_FILE")" ]]; then
  (( ALLOW_PROD )) || die "the target is the PRODUCTION database of $API_ENV_FILE; refusing (see --help)"
  read -r -p "Type RESTORE PRODUCTION to overwrite the production database: " answer
  [[ "$answer" == "RESTORE PRODUCTION" ]] || die "not confirmed"
fi

# Checksum.
sum_file="${FILE%.dump*}.sha256"
if [[ -r "$sum_file" ]]; then
  (cd "$(dirname "$FILE")" && sha256sum --quiet -c "$(basename "$sum_file")") || die "checksum mismatch: $FILE"
  log "checksum ok"
else
  warn "no checksum file $sum_file"
fi

plain="$FILE"
if [[ "$FILE" == *.gpg ]]; then
  need gpg
  plain="$(umask 077; mktemp "${TMPDIR:-/tmp}/np-restore.XXXXXX")"
  gpg --batch --yes --decrypt --output "$plain" "$FILE"
fi

image="${CLIENT_IMAGE:-$(pg_image_for "$target_envf")}"
tables="$(pg_readonly "$image" "$target_envf" \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'" | tr -d '[:space:]')"
target_db="$(pg_readonly "$image" "$target_envf" "SELECT current_database()" | tr -cd 'A-Za-z0-9_-')"
log "target database '$target_db' has $tables tables in public; client $image"
if (( tables > 0 && CLEAN == 0 )); then
  die "the target database is not empty; use an empty database or --clean (drops the dumped objects first)"
fi
if (( ! YES )); then
  read -r -p "Restore $(basename "$FILE") into '$target_db'? [y/N] " answer
  [[ "$answer" == y || "$answer" == Y ]] || die "aborted"
fi

clean_args=""
(( CLEAN )) && clean_args="--clean --if-exists"
run pg_client "$image" "$target_envf" 'psql -X -q -v ON_ERROR_STOP=1 -d "$NP_DB" -c "CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\""'
# pg_restore turns the archive into SQL inside the client container and psql applies it in ONE transaction
# (all or nothing). "CREATE SCHEMA public" / "COMMENT ON SCHEMA public" are dropped: the target always has a
# public schema (pg_dump --schema=public writes them, and they would fail there).
restore_cmd="pg_restore -f - --no-owner --no-privileges $clean_args \
  | sed -e '/^CREATE SCHEMA public;\$/d' -e '/^COMMENT ON SCHEMA public IS /d' \
  | psql -X -q -v ON_ERROR_STOP=1 --single-transaction -d \"\$NP_DB\" > /dev/null"
if [[ "$DRY_RUN" == "1" ]]; then
  log "[dry-run] $restore_cmd < $FILE"
  exit 0
fi
log "restoring (one transaction) ..."
pg_client "$image" "$target_envf" "set -o pipefail 2>/dev/null || true
$restore_cmd" < "$plain"
log "restore finished"

counts="${FILE%.dump*}.counts.tsv"
if [[ -r "$counts" ]]; then
  after="$(pg_readonly "$image" "$target_envf" "$(cat "$SCRIPT_DIR/sql/row-counts.sql")")"
  if diff <(sort "$counts") <(printf '%s\n' "$after" | sort) > /dev/null; then
    log "row counts identical to the backup ($(wc -l < "$counts") tables)"
  else
    warn "row counts differ from the backup:"
    diff <(sort "$counts") <(printf '%s\n' "$after" | sort) >&2 || true
    exit 3
  fi
else
  warn "no $counts, row counts not compared"
fi
