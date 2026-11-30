#!/bin/sh
# Entry point of the production image (Phase 31). One image, several commands:
#   serve            start the API (default)
#   migrate          run pending TypeORM migrations (dist/migrations), then exit
#   migrate-show     list migrations and whether they ran (read-only), then exit
#   migrate-revert   revert the LAST migration, then exit (rollback only, see RUNBOOK)
#   reconcile [--fix] rewards reconciliation (Phase 15)
#   media-make-private [--apply]  RUNBOOK D.2 step 4: files of unpublished PROT to private (dry run without --apply; Phase 33)
#   generate-keys    print a NEW RS256 key pair for JWT_* (writes nothing)
# Anything else is executed as given (for example: sh).
set -eu

TYPEORM="node /app/node_modules/typeorm/cli.js"
DATA_SOURCE="-d /app/dist/config/typeorm.config.js"

cmd="${1:-serve}"
[ "$#" -gt 0 ] && shift

case "$cmd" in
  serve)          exec node /app/dist/main.js "$@" ;;
  migrate)        exec $TYPEORM migration:run $DATA_SOURCE "$@" ;;
  migrate-show)   exec $TYPEORM migration:show $DATA_SOURCE "$@" ;;
  migrate-revert) exec $TYPEORM migration:revert $DATA_SOURCE "$@" ;;
  reconcile)      exec node /app/dist/modules/rewards/scripts/reconcile.js "$@" ;;
  media-make-private) exec node /app/dist/modules/prot/scripts/make-media-private.js "$@" ;;
  generate-keys)  exec node /app/dist/modules/auth-core/scripts/generate-keys.js "$@" ;;
  *)              exec "$cmd" "$@" ;;
esac
