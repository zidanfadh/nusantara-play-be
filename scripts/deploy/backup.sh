#!/usr/bin/env bash
# backup.sh (Phase 31): compressed pg_dump of the application schema, with row counts, checksum, optional
# GPG encryption and retention.
#
#   scripts/deploy/backup.sh [--label NAME] [--env-file FILE] [--dir DIR] [--no-prune] [--dry-run]
#
# Output files in BACKUP_DIR (default /var/backups/nusantara, mode 700):
#   nusantara-<db>-<UTC time>-<label>.dump[.gpg]   pg_dump custom format (-Fc, compressed), schemas BACKUP_SCHEMAS
#   ...counts.tsv                                    exact row count per table at backup time (restore.sh compares)
#   ...sha256                                        checksum of the dump file as stored
# The last line on stdout is the dump path (deploy.sh reads it).
#
# Restore: scripts/deploy/restore.sh --file <dump> --target-env <env file of an EMPTY database>   (RUNBOOK E.3)
# Never restore over production without the runbook: restore.sh refuses the API's own database by default.
NP_SCRIPT=backup
# shellcheck source=lib.sh
. "$(dirname "$0")/lib.sh"

LABEL="manual"
ENV_FILE="$API_ENV_FILE"
PRUNE=1
while [[ $# -gt 0 ]]; do
  case "$1" in
    --label) LABEL="$2"; shift 2 ;;
    --env-file) ENV_FILE="$2"; shift 2 ;;
    --dir) BACKUP_DIR="$2"; shift 2 ;;
    --no-prune) PRUNE=0; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done
[[ "$LABEL" =~ ^[A-Za-z0-9._-]{1,60}$ ]] || die "--label may contain letters, digits, . _ - only"
[[ "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ ]] || die "BACKUP_RETENTION_DAYS must be a number"
need docker
[[ -z "$BACKUP_GPG_RECIPIENT" ]] || need gpg

partial=""
trap 'cleanup_db_env; [[ -n "$partial" && -f "$partial" ]] && rm -f "$partial"' EXIT
db_env_file "$ENV_FILE"; envf="$NP_DB_ENV"

pg_image="$(pg_image_for "$envf")"
dbname="$(pg_readonly "$pg_image" "$envf" "SELECT current_database()" | tr -cd 'A-Za-z0-9_-')"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
base="$BACKUP_DIR/nusantara-${dbname}-${stamp}-${LABEL}"
log "backup of database '$dbname' with $pg_image, schemas: $BACKUP_SCHEMAS"

if [[ "$DRY_RUN" == "1" ]]; then
  log "[dry-run] would write $base.dump (+ .counts.tsv, .sha256)"
  exit 0
fi

(umask 077; mkdir -p "$BACKUP_DIR")
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

# 1. Row counts (read-only) at backup time.
pg_readonly "$pg_image" "$envf" "$(cat "$SCRIPT_DIR/sql/row-counts.sql")" > "$base.counts.tsv"
log "row counts: $(wc -l < "$base.counts.tsv") tables"

# 2. The dump, streamed out of the client container (no bind mount, nothing secret on the command line).
schema_args=""
for s in $BACKUP_SCHEMAS; do
  [[ "$s" =~ ^[a-z_][a-z0-9_]*$ ]] || die "invalid schema name in BACKUP_SCHEMAS: $s"
  schema_args+=" --schema=$s"
done
partial="$base.dump.partial"
(umask 077
 pg_client "$pg_image" "$envf" \
   "pg_dump -d \"\$NP_DB\" --format=custom --compress=6 --no-owner --no-privileges$schema_args" > "$partial")

# 3. Check that the archive is readable and not empty.
entries="$(pg_client "$pg_image" "$envf" 'pg_restore --list' < "$partial" | grep -c ' TABLE DATA ' || true)"
(( entries > 0 )) || die "the dump looks empty (no TABLE DATA entries)"
mv "$partial" "$base.dump"; partial=""
final="$base.dump"

# 4. Optional encryption with a GPG public key (the private key never lives on the server).
if [[ -n "$BACKUP_GPG_RECIPIENT" ]]; then
  gpg --batch --yes --trust-model always --encrypt --recipient "$BACKUP_GPG_RECIPIENT" \
      --output "$base.dump.gpg" "$base.dump"
  rm -f "$base.dump"
  final="$base.dump.gpg"
fi
(cd "$BACKUP_DIR" && sha256sum "$(basename "$final")" > "$base.sha256")
chmod 600 "$final" "$base.counts.tsv" "$base.sha256"
log "written: $final ($(du -h "$final" | cut -f1), $entries tables in the archive)"

# 5. Retention: delete backups older than BACKUP_RETENTION_DAYS, but always keep the newest 3.
if (( PRUNE == 1 )) && (( BACKUP_RETENTION_DAYS > 0 )); then
  mapfile -t keep < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'nusantara-*.dump*' ! -name '*.partial' \
                        -printf '%T@ %p\n' | sort -rn | head -3 | cut -d' ' -f2-)
  while IFS= read -r old; do
    [[ -n "$old" ]] || continue
    skip=0; for k in "${keep[@]}"; do [[ "$k" == "$old" ]] && skip=1; done
    (( skip )) && continue
    stem="${old%.dump*}"
    log "retention: removing $(basename "$stem").*"
    rm -f "$stem".dump "$stem".dump.gpg "$stem".counts.tsv "$stem".sha256
  done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'nusantara-*.dump*' ! -name '*.partial' \
             -mtime "+$BACKUP_RETENTION_DAYS" 2>/dev/null)
fi

echo "Restore (into an EMPTY database): scripts/deploy/restore.sh --file $final --target-env <env file>" >&2
printf '%s\n' "$final"
