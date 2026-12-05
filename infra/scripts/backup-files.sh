#!/usr/bin/env bash
# Nightly off-site copy of uploaded files: SeaweedFS (or MinIO) buckets → Cloudflare R2 / Backblaze B2.
# Runs rclone in a throwaway container, so nothing is installed on the VPS.
#
#   Cron on the VPS (03:30 Kampala = 00:30 UTC):
#     30 0 * * * /opt/edu/backup-files.sh >> /var/log/edu-backup-files.log 2>&1
#
# Needs these variables (put them in /opt/edu/backup.env, chmod 600):
#   SRC_ENDPOINT=https://files.example.ug  SRC_ACCESS_KEY=...  SRC_SECRET_KEY=...
#   DST_ENDPOINT=https://<account>.r2.cloudflarestorage.com  DST_ACCESS_KEY=...  DST_SECRET_KEY=...
#   DST_BUCKET=edu-backup
#   BUCKETS="edu-public edu-private"
# `sync` mirrors deletions; versioning/lifecycle rules on the destination bucket keep 30 days of history.
set -euo pipefail
ENV_FILE="${ENV_FILE:-/opt/edu/backup.env}"
# shellcheck disable=SC1090
[ -f "$ENV_FILE" ] && set -a && . "$ENV_FILE" && set +a
: "${SRC_ENDPOINT:?}" "${SRC_ACCESS_KEY:?}" "${SRC_SECRET_KEY:?}" "${DST_ENDPOINT:?}" "${DST_ACCESS_KEY:?}" "${DST_SECRET_KEY:?}" "${DST_BUCKET:?}"
BUCKETS="${BUCKETS:-edu-public edu-private}"

for b in $BUCKETS; do
  echo "$(date -u +%FT%TZ) sync $b → $DST_BUCKET/$b"
  docker run --rm \
    -e RCLONE_CONFIG_SRC_TYPE=s3 -e RCLONE_CONFIG_SRC_PROVIDER=Other -e RCLONE_CONFIG_SRC_ENDPOINT="$SRC_ENDPOINT" \
    -e RCLONE_CONFIG_SRC_ACCESS_KEY_ID="$SRC_ACCESS_KEY" -e RCLONE_CONFIG_SRC_SECRET_ACCESS_KEY="$SRC_SECRET_KEY" \
    -e RCLONE_CONFIG_SRC_FORCE_PATH_STYLE=true \
    -e RCLONE_CONFIG_DST_TYPE=s3 -e RCLONE_CONFIG_DST_PROVIDER=Other -e RCLONE_CONFIG_DST_ENDPOINT="$DST_ENDPOINT" \
    -e RCLONE_CONFIG_DST_ACCESS_KEY_ID="$DST_ACCESS_KEY" -e RCLONE_CONFIG_DST_SECRET_ACCESS_KEY="$DST_SECRET_KEY" \
    -e RCLONE_CONFIG_DST_FORCE_PATH_STYLE=true -e RCLONE_CONFIG_DST_NO_CHECK_BUCKET=true \
    rclone/rclone:1.68 sync "src:$b" "dst:$DST_BUCKET/$b" --fast-list --transfers 8 --checksum --stats-one-line -v
done
echo "$(date -u +%FT%TZ) done"
