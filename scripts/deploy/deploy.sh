#!/usr/bin/env bash
# deploy.sh (Phase 31): one backend deployment, with a backup before it and an automatic rollback.
#
#   scripts/deploy/deploy.sh [--ref origin/main] [--no-pull] [--tag TAG] [--skip-backup] [--dry-run]
#
# Steps (each logged; RUNBOOK B.1 explains them):
#   1. lock, checks (docker, env file, disk space)
#   2. git fetch + checkout --detach <ref> (unless --no-pull or --tag), build image nusantara-api:<UTC time>-<sha>
#      (--tag TAG: use an image that already exists, no build)
#   3. self-hosted database only: make sure the db container runs
#   4. backup.sh --label pre-deploy-<tag>            (stop on failure)
#   5. migrate-check.sh --image <new image>          (read-only; stop if the schema is not at a known state)
#   6. migrations with the NEW image (the old API keeps serving; every pending migration is additive)
#   7. switch the API container to the new image
#   8. health check (GET /api/health = 200 and "status":"ok" within HEALTH_TIMEOUT seconds)
#   9. healthy -> record current/previous tag, keep the 3 newest images
#      unhealthy -> automatic rollback to the previous tag + health check; migrations are NOT reverted
#
# --dry-run prints every changing command and runs only the read-only ones (the migration check included).
# Exit 0 = deployed, 1 = failed (rolled back when possible), 2 = refused before changing anything but the backup.
NP_SCRIPT=deploy
# shellcheck source=lib.sh
. "$(dirname "$0")/lib.sh"

REF="origin/main"; PULL=1; TAG=""; SKIP_BACKUP=0
MIN_FREE_GB="${MIN_FREE_GB:-3}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --ref) REF="$2"; shift 2 ;;
    --no-pull) PULL=0; shift ;;
    --tag) TAG="$2"; PULL=0; shift 2 ;;
    --skip-backup) SKIP_BACKUP=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) sed -n '2,21p' "$0"; exit 0 ;;
    *) die "unknown argument: $1 (see --help)" ;;
  esac
done

# ---- 1. checks ---------------------------------------------------------------------------------------
need docker; need curl
docker compose version >/dev/null 2>&1 || die "docker compose plugin missing"
require_env_file
take_lock
free_gb="$(df -Pk "$APP_DIR" | awk 'NR==2 {print int($4/1048576)}')"
(( free_gb >= MIN_FREE_GB )) || die "only ${free_gb} GB free on the disk of $APP_DIR (need ${MIN_FREE_GB})"
prev="$(state_get current)"
log "current deployment: ${prev:-<none recorded>}; database mode: $DB_MODE; dry-run: $DRY_RUN"

# ---- 2. image ------------------------------------------------------------------------------------------
if [[ -z "$TAG" ]]; then
  need git
  if (( PULL )); then
    run git -C "$APP_DIR" fetch --prune origin
    run git -C "$APP_DIR" checkout --detach "$REF"
  fi
  sha="$(git -C "$APP_DIR" rev-parse --short=12 HEAD)"
  [[ -z "$(git -C "$APP_DIR" status --porcelain --untracked-files=no)" ]] \
    || warn "the checkout in $APP_DIR has local changes; they are built into the image"
  TAG="$(date -u +%Y%m%d%H%M)-$sha"
  export API_TAG="$TAG"
  run compose build api
else
  [[ "$TAG" =~ ^[A-Za-z0-9._-]{1,100}$ ]] || die "invalid --tag"
  export API_TAG="$TAG"
  docker image inspect "nusantara-api:$TAG" >/dev/null 2>&1 || die "image nusantara-api:$TAG does not exist"
fi
log "new image: nusantara-api:$TAG"
[[ "$TAG" != "$prev" ]] || warn "this tag is already the current deployment; it is restarted"

# ---- 3. self-hosted database -------------------------------------------------------------------------
if [[ "$DB_MODE" == "selfhosted" ]]; then
  run compose up -d --wait db
fi

# ---- 4. backup -------------------------------------------------------------------------------------------
if (( SKIP_BACKUP )); then
  warn "--skip-backup: NO backup is taken before the migrations"
elif [[ "$DRY_RUN" == "1" ]]; then
  "$SCRIPT_DIR/backup.sh" --label "pre-deploy-$TAG" --dry-run >/dev/null
else
  backup_file="$("$SCRIPT_DIR/backup.sh" --label "pre-deploy-$TAG" | tail -n 1)"
  [[ -s "$backup_file" ]] || die "backup failed; nothing deployed"
  log "pre-deploy backup: $backup_file"
fi

# ---- 5. read-only migration check ---------------------------------------------------------------------
set +e
if [[ "$DRY_RUN" == "1" ]] && ! docker image inspect "nusantara-api:$TAG" >/dev/null 2>&1; then
  log "[dry-run] image not built, so only the schema state is shown"
  "$SCRIPT_DIR/migrate-check.sh" --schema-only
else
  "$SCRIPT_DIR/migrate-check.sh" --image "nusantara-api:$TAG"
fi
rc=$?
set -e
(( rc == 0 )) || die "migrate-check refused (exit $rc); the running API was not touched" 2

# ---- 6. migrations ---------------------------------------------------------------------------------------
run compose run --rm --no-deps -T api migrate

# ---- 7. switch -------------------------------------------------------------------------------------------
run compose up -d --no-deps --force-recreate api
if [[ "$DRY_RUN" == "1" ]]; then
  log "[dry-run] would wait for $HEALTH_URL and record nusantara-api:$TAG as current"
  exit 0
fi

# ---- 8./9. health, record or roll back ---------------------------------------------------------------
if wait_healthy; then
  [[ -n "$prev" && "$prev" != "$TAG" ]] && state_set previous "$prev"
  state_set current "$TAG"
  keep=("$TAG" "$prev")
  mapfile -t old < <(docker image ls nusantara-api --format '{{.CreatedAt}}|{{.Tag}}' | sort -r | cut -d'|' -f2 | tail -n +4)
  for t in "${old[@]}"; do
    [[ "$t" == "<none>" || " ${keep[*]} " == *" $t "* ]] && continue
    docker image rm "nusantara-api:$t" >/dev/null 2>&1 && log "removed old image nusantara-api:$t" || true
  done
  log "DEPLOYED nusantara-api:$TAG (previous: ${prev:-none})"
  exit 0
fi

warn "health check FAILED for nusantara-api:$TAG within ${HEALTH_TIMEOUT}s; last API log lines:"
compose logs --no-color --tail 60 api >&2 || true
if [[ -n "$prev" && "$prev" != "$TAG" ]]; then
  log "ROLLBACK to nusantara-api:$prev"
  export API_TAG="$prev"
  run compose up -d --no-deps --force-recreate api
  if wait_healthy; then
    log "rolled back: nusantara-api:$prev is serving again"
  else
    warn "the previous image is ALSO unhealthy: check the database and the env file (RUNBOOK E.5)"
  fi
  log "The migrations of $TAG were NOT reverted: they are additive and the previous code ignores them."
  log "Revert one only if a person decided so: compose run --rm api migrate-revert (RUNBOOK B.1)."
else
  warn "no previous deployment recorded: the API is DOWN. Fix the cause and redeploy (RUNBOOK B.1)."
fi
exit 1
