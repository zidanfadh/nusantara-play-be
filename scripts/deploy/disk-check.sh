#!/usr/bin/env bash
# disk-check.sh (Phase 31): warns when a filesystem is fuller than the limit (default 85 %).
#   scripts/deploy/disk-check.sh [--limit 85] [PATH ...]      (default paths: / and /var/lib/docker)
# Exit 0 = all below the limit, 1 = at least one at or above it (logged to syslog with tag "nusantara").
set -euo pipefail
LIMIT=85
paths=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --limit) LIMIT="$2"; shift 2 ;;
    -h|--help) sed -n '2,4p' "$0"; exit 0 ;;
    *) paths+=("$1"); shift ;;
  esac
done
[[ "$LIMIT" =~ ^[0-9]+$ ]] || { echo "--limit must be a number" >&2; exit 2; }
(( ${#paths[@]} )) || paths=(/ /var/lib/docker)
status=0
for p in "${paths[@]}"; do
  [[ -e "$p" ]] || continue
  used="$(df -P "$p" | awk 'NR==2 {gsub("%", "", $5); print $5}')"
  if (( used >= LIMIT )); then
    msg="DISK ALERT: $p is ${used}% full (limit ${LIMIT}%)"
    echo "$msg" >&2
    command -v logger >/dev/null 2>&1 && logger -t nusantara "$msg"
    status=1
  else
    echo "disk ok: $p ${used}% used"
  fi
done
exit "$status"
