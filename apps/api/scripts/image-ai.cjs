// Image AI (Real-ESRGAN on this server, free): does it work, and the pictures from before it was switched on.
//   node scripts/image-ai.cjs                    try it on one demo photo: says how long it takes here
//   node scripts/image-ai.cjs --old --dry-run    count the old photos and logos
//   node scripts/image-ai.cjs --old              hand them to the worker, which does them one by one
// Dev: pnpm --filter @edu/api build, then pnpm --filter @edu/api image-ai [--old] [--dry-run]
const { readFileSync } = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const OLD = process.argv.includes('--old');
const DRY = process.argv.includes('--dry-run');

async function test() {
  const { upscaleImage } = require('../dist/media/image-ai.js');
  const photo = readFileSync(path.join(__dirname, 'demo-photos/classroom-chairs.jpg'));
  const small = await sharp(photo).resize(600).jpeg().toBuffer();
  const started = Date.now();
  try {
    const { width, height } = await sharp(await upscaleImage(small)).metadata();
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`WORKS: 600 px photo became ${width}x${height} in ${seconds} seconds.`);
  } catch (e) {
    console.error(`DOES NOT WORK: ${e.message}`);
    process.exit(1);
  }
}

async function old() {
  const { NestFactory } = require('@nestjs/core');
  const { WorkerModule } = require('../dist/worker.module.js');
  const { MediaQueue } = require('../dist/media/media.queue.js');
  const { MediaService } = require('../dist/media/media.service.js');
  if (!DRY && !MediaService.aiEnabled()) {
    console.error('OFF: the AI needs IMAGE_AI=true and QUEUE_MODE=redis.');
    process.exit(1);
  }
  const app = await NestFactory.createApplicationContext(WorkerModule, { logger: ['error', 'warn'] });
  const n = await app.get(MediaQueue).aiOld({ dryRun: DRY });
  console.log(`${n.photos} photo(s) and ${n.logos} logo(s)${DRY ? ' would go' : ' sent'} to the AI`);
  await app.close();
  process.exit(0);
}

(OLD ? old() : test()).catch((e) => {
  console.error(e);
  process.exit(1);
});
