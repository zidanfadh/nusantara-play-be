#!/usr/bin/env bash
# Local MinIO buckets (Phase 32). Idempotent; run by `npm run storage:up`. Local-only credentials.
set -euo pipefail
mc alias set local http://minio:9000 localminio localminio-dev-only >/dev/null
for bucket in nusantara-play-dev nusantara-play-test; do
  mc mb --ignore-existing "local/${bucket}" >/dev/null
  # Private by default (pending/ and everything else) ...
  mc anonymous set none "local/${bucket}" >/dev/null
  # ... anonymous GET only on the public prefixes (production: the bucket policy in docs/deploy/s3-bucket-policy.json).
  mc anonymous set download "local/${bucket}/prot/" >/dev/null
  mc anonymous set download "local/${bucket}/images/" >/dev/null
  echo "bucket ${bucket}: private, public read on prot/ and images/"
done
