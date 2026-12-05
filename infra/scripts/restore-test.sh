#!/usr/bin/env bash
# Restore test: load a Postgres backup into a throwaway PostGIS container and check the data is usable.
# Run monthly (and after any change to backups). Never touches the live database.
#
#   ./restore-test.sh /path/to/backup.dmp        (Coolify backup: pg_dump custom format, optionally .gz)
#
# Download the newest backup first, e.g. with rclone or from Coolify → Database → Backups → Download.
set -euo pipefail
DUMP="${1:?usage: restore-test.sh <backup.dmp[.gz]>}"
NAME="edu-restore-test-$$"
PW="restore-$$"
cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "Starting throwaway PostGIS container…"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD="$PW" -e POSTGRES_DB=edu postgis/postgis:16-3.4 >/dev/null
# The image starts Postgres once to run its init scripts (PostGIS), then restarts it: wait for the second start.
for _ in $(seq 1 90); do [ "$(docker logs "$NAME" 2>&1 | grep -c "ready to accept connections")" -ge 2 ] && break; sleep 2; done

# Restore into an empty database (the image pre-installs PostGIS into its default one, which clashes with the dump).
docker exec "$NAME" createdb -U postgres -T template0 restored
echo "Restoring $DUMP…"
start=$(date +%s)
if [[ "$DUMP" == *.gz ]]; then gunzip -c "$DUMP"; else cat "$DUMP"; fi |
  docker exec -i "$NAME" pg_restore -U postgres -d restored --no-owner --no-privileges --exit-on-error
echo "Restored in $(( $(date +%s) - start ))s"

q() { docker exec "$NAME" psql -U postgres -d restored -tAc "$1"; }
echo "Row counts:"
for t in '"User"' '"School"' '"Institution"' '"Programme"' '"Material"' '"Enquiry"' '"Payment"' '"_prisma_migrations"'; do
  printf '  %-22s %s\n' "$t" "$(q "SELECT count(*) FROM $t")"
done
echo "Latest migration: $(q 'SELECT migration_name FROM "_prisma_migrations" ORDER BY finished_at DESC NULLS LAST LIMIT 1')"
echo "Newest user signup: $(q 'SELECT max("createdAt") FROM "User"')"
echo "PostGIS: $(q 'SELECT postgis_version()')"
[ "$(q 'SELECT count(*) FROM "User"')" -gt 0 ] || { echo "FAIL: no users in backup"; exit 1; }
echo "RESTORE TEST PASSED"
