# Gateway image (docker-compose.coolify.yml → service "files"). See nginx.conf.
FROM nginx:1.27-alpine
COPY infra/gateway/nginx.conf /etc/nginx/nginx.conf
EXPOSE 3000 4000 8333
HEALTHCHECK --interval=15s --timeout=5s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
