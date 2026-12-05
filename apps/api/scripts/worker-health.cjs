// Docker HEALTHCHECK for the worker: healthy while the heartbeat file is younger than 2 minutes.
const fs = require('node:fs');
const file = process.env.WORKER_HEARTBEAT_FILE || '/tmp/worker-heartbeat';
try {
  process.exit(Date.now() - fs.statSync(file).mtimeMs < 120_000 ? 0 : 1);
} catch {
  process.exit(1);
}
