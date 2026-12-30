#!/usr/bin/env bash
# Runs ON THE SERVER; started by import-old-site.ps1. Puts the schools of the old site into the live database:
# backup first, then a trial that changes nothing, then it asks, then it imports and cleans the logos.
set -euo pipefail
FILE="${1:?Give the .jsonl file}"

api=$(docker ps --format '{{.Names}}' | grep '^api-' | head -1 || true)
backup=$(docker ps --format '{{.Names}}' | grep '^backup-' | head -1 || true)
worker=$(docker ps --format '{{.Names}}' | grep '^worker-' | head -1 || true)
[ -n "$api" ] || { echo "The api container is not running. Nothing was changed."; exit 1; }
[ -n "$backup" ] || { echo "The backup container is not running. Nothing was changed."; exit 1; }
docker exec "$api" test -f scripts/import-old-site.cjs || { echo "This version of the site cannot import yet. Nothing was changed."; exit 1; }

echo
echo "1/4 Backup of the live database ..."
dump="/backups/db/edu-before-old-site-$(date -u +%Y-%m-%d_%H%M%S).dmp"
docker exec "$backup" pg_dump -h postgres -U edu -d edu -Fc -f "$dump"
docker exec "$backup" sh -c "pg_restore --list '$dump' > /dev/null"
docker exec "$backup" ls -lh "$dump"

echo
echo "2/4 Trial, nothing changes yet ..."
docker cp "$FILE" "$api:/tmp/old-site.jsonl"
docker exec -u root "$api" chmod 644 /tmp/old-site.jsonl
docker exec "$api" node scripts/import-old-site.cjs /tmp/old-site.jsonl --dry-run

echo
read -r -p "Add these schools to the live site now? Type yes: " answer
if [ "$answer" != "yes" ]; then
  docker exec -u root "$api" rm -f /tmp/old-site.jsonl
  rm -f "$FILE"
  echo "Stopped. Nothing was changed."
  exit 0
fi

echo
echo "3/4 Adding the schools ..."
docker exec "$api" node scripts/import-old-site.cjs /tmp/old-site.jsonl
docker exec -u root "$api" rm -f /tmp/old-site.jsonl
rm -f "$FILE"

echo
echo "4/4 Cleaning the logos (a few minutes) ..."
# In the worker: it is heavy (AI), and the api serves the visitors.
docker exec "${worker:-$api}" node scripts/clean-logos.cjs || echo "The schools are in, but cleaning the logos failed. The logos still show."

echo
echo "Done. The backup from before is $dump (kept 14 days)."
