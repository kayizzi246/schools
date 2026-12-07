#!/bin/sh
# Backup service for the Coolify stack (no outside services, no extra cost).
#   - database: pg_dump (custom format) at start and every night at 23:00 UTC (02:00 Kampala); keeps BACKUP_DB_DAYS
#   - uploaded files (SeaweedFS data, mounted read-only at /files): weekly on Sunday night, and at start when none
#     exists yet; keeps BACKUP_FILES_DAYS
# Output in /backups/db and /backups/files (volume "backups"). Copy them off the server with
# infra/scripts/download-backups.ps1. Restore: docs/DEPLOY_COOLIFY_GIT.md section 4.
set -u
DB_DAYS="${BACKUP_DB_DAYS:-14}"
FILES_DAYS="${BACKUP_FILES_DAYS:-28}"
mkdir -p /backups/db /backups/files

backup_db() {
  stamp=$(date -u +%Y-%m-%d_%H%M)
  out="/backups/db/edu-$stamp.dmp"
  if pg_dump -h postgres -U edu -d edu -Fc -f "$out.part"; then
    mv "$out.part" "$out"
    echo "$(date -u) database backup ok: $out ($(du -h "$out" | cut -f1))"
    date -u +%s > /backups/.last-db-ok
  else
    rm -f "$out.part"
    echo "$(date -u) DATABASE BACKUP FAILED" >&2
  fi
  find /backups/db -name 'edu-*.dmp' -mtime +"$DB_DAYS" -delete
}

backup_files() {
  stamp=$(date -u +%Y-%m-%d_%H%M)
  out="/backups/files/files-$stamp.tar.gz"
  if tar -czf "$out.part" -C /files .; then
    mv "$out.part" "$out"
    echo "$(date -u) files backup ok: $out ($(du -h "$out" | cut -f1))"
  else
    rm -f "$out.part"
    echo "$(date -u) FILES BACKUP FAILED" >&2
  fi
  find /backups/files -name 'files-*.tar.gz' -mtime +"$FILES_DAYS" -delete
}

backup_db
[ -z "$(ls /backups/files)" ] && backup_files

while true; do
  now=$(date -u +%s)
  next=$(( now - now % 86400 + 82800 )) # today 23:00 UTC
  [ "$next" -le "$now" ] && next=$(( next + 86400 ))
  sleep $(( next - now ))
  backup_db
  [ "$(date -u +%u)" = 7 ] && backup_files
done
