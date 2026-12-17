import { fork } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';

/** The result is a different picture: do not try again, it would come out the same. */
export class ImageAiSkipped extends Error {}

/** Longest side that goes into the model, which makes it 4 times larger. More takes much longer and shows no more. */
export const AI_INPUT = 640;
const SCRIPT = path.join(__dirname, '../../ai/upscale.cjs'); // the same from src/media and dist/media
const TIMEOUT_MS = 10 * 60_000;

type Raw = { pixels: Buffer; width: number; height: number };

/**
 * Make a picture larger and cleaner with Real-ESRGAN (owner, 2026-12-17: "i want free"; replaces Gemini): an open model
 * that runs on our own server, so no key, no cost, and no picture leaves it. Used by the API and scripts/*.cjs.
 */
export async function upscaleImage(input: Buffer): Promise<Buffer> {
  // White behind transparent logos (logos are shown on white).
  const { data, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: AI_INPUT, height: AI_INPUT, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = { width: info.width, height: info.height, channels: 3 as const };
  const result = await runModel({ pixels: data, width: info.width, height: info.height });
  const out = await sharp(result.pixels, {
    raw: { width: result.width, height: result.height, channels: 3 },
  })
    .png({ compressionLevel: 3 })
    .toBuffer();
  if (!(await samePicture(await sharp(data, { raw }).png().toBuffer(), out)))
    throw new ImageAiSkipped('the AI changed the picture too much');
  return out;
}

function runModel(input: Raw): Promise<Raw> {
  return new Promise((resolve, reject) => {
    const child = fork(SCRIPT, { serialization: 'advanced', execArgv: [] });
    const done = (error?: Error, out?: Raw) => {
      clearTimeout(timer);
      child.kill('SIGKILL');
      if (out) resolve(out);
      else reject(error!);
    };
    const timer = setTimeout(() => done(new Error('the AI took too long')), TIMEOUT_MS);
    child.once('message', (out: Raw) => done(undefined, out));
    child.once('error', done);
    child.once('exit', (code, signal) => done(new Error(`the AI stopped (${signal ?? code})`))); // no effect after a result
    child.send(input, (e) => e && done(e));
  });
}

/**
 * Does `a` show clearly more detail than `b`, the same picture? Adds up the edges of a grey 1200 px copy, cleaned
 * of noise first, as noise looks like detail. The model sharpens every edge a little, so the limit is high: on 9 demo
 * photos it gave 0.83 to 1.31 times the edges for the sharp originals and 1.35 to 2.16 for blurred copies, except one
 * very blurred copy (1.16), which would stay as it is.
 */
export async function moreDetail(a: Buffer, b: Buffer): Promise<boolean> {
  const [da, db] = await Promise.all([a, b].map(edges));
  return da! > db! * 1.32;
}

async function edges(input: Buffer): Promise<number> {
  const { data, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize(1200, 1200, { fit: 'inside' })
    .flatten({ background: '#ffffff' })
    .toColourspace('b-w')
    .median(3)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const at = (x: number, y: number) => data[(y * w + x) * c]!;
  let sum = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++)
      sum += Math.abs(4 * at(x, y) - at(x - 1, y) - at(x + 1, y) - at(x, y - 1) - at(x, y + 1));
  return sum / (w * h);
}

/**
 * Is `b` still the same picture as `a`? Compares the shape and a small grey copy of both. It catches moved, added or
 * removed things and strong colour changes, not small changes such as a face or tiny writing.
 */
export async function samePicture(a: Buffer, b: Buffer): Promise<boolean> {
  const [ma, mb] = await Promise.all([sharp(a).metadata(), sharp(b).metadata()]);
  const ratio = ma.width / ma.height / (mb.width / mb.height);
  if (Math.abs(ratio - 1) > 0.04) return false;
  const [pa, pb] = await Promise.all(
    [a, b].map((x) =>
      sharp(x)
        .flatten({ background: '#ffffff' })
        .resize(32, 32, { fit: 'fill' })
        .toColourspace('b-w')
        .raw()
        .toBuffer(),
    ),
  );
  let diff = 0;
  for (let i = 0; i < pa!.length; i++) diff += Math.abs(pa![i]! - pb![i]!);
  return diff / pa!.length <= 14;
}
