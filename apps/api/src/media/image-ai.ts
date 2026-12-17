import sharp from 'sharp';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/**
 * Gemini will not do this picture (bad request, refused, or the result is a different picture): do not try again.
 * `setup` = it will do no picture at all until the key, the billing or the model name is put right.
 */
export class ImageAiSkipped extends Error {
  constructor(
    message: string,
    readonly setup = false,
  ) {
    super(message);
  }
}

type Interaction = {
  status?: string;
  steps?: { type: string; content?: { type: string; data?: string }[] }[];
  error?: { message?: string };
};

/**
 * Enlarge a small picture with Gemini's "upscale" task (owner, 2026-12-16): up to 2K, keeping the composition and the
 * shape. No prompt is sent: this task takes pictures only. `store: false` so Google keeps no copy in the project's
 * logs, and the picture is re-encoded first, which removes EXIF (GPS). Used by the API and scripts/clean-logos.cjs.
 */
export async function upscaleImage(
  input: Buffer,
  { apiKey, model, maxSide }: { apiKey: string; model: string; maxSide?: number },
): Promise<Buffer> {
  // White behind transparent logos (logos are shown on white). PNG: no new compression marks to enlarge.
  const png = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .png()
    .toBuffer();
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json', 'api-revision': '2026-05-20' },
    body: JSON.stringify({
      model,
      store: false,
      input: [{ type: 'image', mime_type: 'image/png', data: png.toString('base64') }],
      generation_config: { image_config: { task: 'upscale' } },
      response_format: { type: 'image', image_size: '2K', mime_type: 'image/png' },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  // Errors come wrapped in a list: [{ error }].
  const json = (await res.json().catch(() => ({}))) as Interaction | Interaction[];
  const body = (Array.isArray(json) ? json[0] : json) ?? {};
  if (!res.ok) {
    const text = `Gemini ${res.status}: ${body.error?.message?.slice(0, 300) ?? 'no details'}`;
    // Busy or down: the queue tries again later. Anything else would fail the same way.
    if (res.status === 429 || res.status >= 500) throw new Error(text);
    throw new ImageAiSkipped(text, [401, 403, 404].includes(res.status) || /api key|billing/i.test(text));
  }
  const data = body.steps
    ?.filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .find((c) => c.type === 'image' && c.data)?.data;
  if (!data) throw new ImageAiSkipped(`Gemini gave no picture (${body.status ?? 'no status'})`);
  const out = Buffer.from(data, 'base64');
  if (!(await samePicture(png, out))) throw new ImageAiSkipped('Gemini changed the picture too much');
  return out;
}

/**
 * Does `a` show clearly more detail than `b`, the same picture? Adds up the edges of a grey 800 px copy, cleaned of
 * noise first, as noise looks like detail. Checked on the demo photos: the same photo blurred has 41 to 70% of the
 * edges of the sharp one.
 */
export async function moreDetail(a: Buffer, b: Buffer): Promise<boolean> {
  const [da, db] = await Promise.all([a, b].map(edges));
  return da! > db! * 1.05;
}

async function edges(input: Buffer): Promise<number> {
  const { data, info } = await sharp(input, { failOn: 'none' })
    .rotate()
    .resize(800, 800, { fit: 'inside' })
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
