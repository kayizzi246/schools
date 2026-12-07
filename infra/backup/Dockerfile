# Backup service image (docker-compose.coolify.yml → "backup"). pg_dump 16 matches the PostGIS 16 server.
FROM postgres:16-alpine
COPY infra/backup/backup.sh /usr/local/bin/backup.sh
RUN chmod +x /usr/local/bin/backup.sh
# Healthy while the last successful database backup is younger than 26 hours.
HEALTHCHECK --interval=10m --timeout=10s --start-period=5m \
  CMD [ -f /backups/.last-db-ok ] && [ $(( $(date -u +%s) - $(cat /backups/.last-db-ok) )) -lt 93600 ]
ENTRYPOINT ["/usr/local/bin/backup.sh"]
