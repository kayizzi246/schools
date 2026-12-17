// Image AI (Gemini): does it work, and the pictures from before it was switched on.
//   node scripts/image-ai.cjs                    test the key with one demo photo (about $0.05), says what is wrong
//   node scripts/image-ai.cjs --old --dry-run    count the old photos and logos, free
//   node scripts/image-ai.cjs --old              send them to the AI (about $0.05 each); the worker does them one by one
// Dev: pnpm --filter @edu/api build, then pnpm --filter @edu/api image-ai [--old] [--dry-run]
const { readFileSync } = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const OLD = process.argv.includes('--old');
const DRY = process.argv.includes('--dry-run');

async function test() {
  const { env } = require('../dist/config/env.js');
  const { upscaleImage } = require('../dist/media/image-ai.js');
  if (!env.GEMINI_API_KEY) {
    console.error(
      'OFF: GEMINI_API_KEY is empty. Set it for the api AND the worker, then restart or redeploy both.',
    );
    process.exit(1);
  }
  const photo = readFileSync(path.join(__dirname, 'demo-photos/classroom-chairs.jpg'));
  const small = await sharp(photo).resize(600).jpeg().toBuffer();
  console.log(`Sending one 600 px demo photo to ${env.IMAGE_AI_MODEL}...`);
  const started = Date.now();
  try {
    const out = await upscaleImage(small, { apiKey: env.GEMINI_API_KEY, model: env.IMAGE_AI_MODEL });
    const { width, height } = await sharp(out).metadata();
    console.log(
      `WORKS: got ${width}x${height} back in ${Math.round((Date.now() - started) / 1000)} seconds.`,
    );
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
    console.error('OFF: GEMINI_API_KEY is empty.');
    process.exit(1);
  }
  const app = await NestFactory.createApplicationContext(WorkerModule, { logger: ['error', 'warn'] });
  const n = await app.get(MediaQueue).aiOld({ dryRun: DRY });
  const cost = ((n.photos + n.logos) * 0.05).toFixed(2);
  console.log(
    `${n.photos} photo(s) and ${n.logos} logo(s)${DRY ? ' would go' : ' sent'} to the AI, about $${cost}`,
  );
  await app.close();
  process.exit(0);
}

(OLD ? old() : test()).catch((e) => {
  console.error(e);
  process.exit(1);
});
