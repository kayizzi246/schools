import sharp from 'sharp';
import { env } from '../config/env';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ImageAiSkipped, moreDetail } from './image-ai';
import { MediaService } from './media.service';

/** A logo mark on a white border, at a given size (PNG). */
async function logoPng(size: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#fff"/><circle cx="150" cy="150" r="60" fill="#1d6b37"/></svg>`;
  return sharp(Buffer.from(svg)).resize(size).png().toBuffer();
}

describe('logo clean-up', () => {
  it('trims the border and gives a 512 px WebP', async () => {
    const out = await MediaService.cleanLogo(await logoPng(64));
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width!, meta.height!)).toBe(512);
  });

  it('knows which logos are small', async () => {
    expect(await MediaService.isSmallLogo(await logoPng(64))).toBe(true);
    expect(await MediaService.isSmallLogo(await logoPng(2000))).toBe(false);
  });
});

/** What Gemini answers with a picture in it. */
const answer = (picture: Buffer) =>
  new Response(
    JSON.stringify({
      status: 'completed',
      steps: [
        { type: 'thought' },
        { type: 'model_output', content: [{ type: 'image', data: picture.toString('base64') }] },
      ],
    }),
  );

describe('AI upscaling (Gemini)', () => {
  const realFetch = global.fetch;
  const key = env.GEMINI_API_KEY;
  beforeEach(() => {
    env.GEMINI_API_KEY = 'test-key';
  });
  afterEach(() => {
    global.fetch = realFetch;
    env.GEMINI_API_KEY = key;
  });

  it('sends only the picture, asks Google not to keep it, and returns the larger one', async () => {
    const big = await logoPng(256);
    let sent: RequestInit | undefined;
    global.fetch = jest.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      sent = init;
      return answer(big);
    }) as typeof fetch;
    const out = await MediaService.aiUpscale(await logoPng(64));
    expect(out.equals(big)).toBe(true);
    expect((sent!.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(sent!.body as string);
    expect(body).toMatchObject({
      model: 'gemini-nano-banana-3',
      store: false,
      generation_config: { image_config: { task: 'upscale' } },
    });
    expect(body.input).toEqual([{ type: 'image', mime_type: 'image/png', data: expect.any(String) }]);
  });

  it('tries again later when Gemini is busy, not when it refuses', async () => {
    const reply = (status: number) =>
      (global.fetch = jest.fn(
        async () => new Response(JSON.stringify({ error: { message: 'no luck' } }), { status }),
      ) as typeof fetch);
    const img = await logoPng(64);
    reply(503);
    const busy = await MediaService.aiUpscale(img).catch((e) => e);
    expect(busy).not.toBeInstanceOf(ImageAiSkipped);
    expect(busy.message).toContain('no luck');
    reply(400);
    await expect(MediaService.aiUpscale(img)).rejects.toBeInstanceOf(ImageAiSkipped);
    // As Gemini really answers a wrong key (2026-12-17): the error is wrapped in a list.
    const wrongKey = [{ error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } }];
    global.fetch = jest.fn(
      async () => new Response(JSON.stringify(wrongKey), { status: 400 }),
    ) as typeof fetch;
    const wrong = await MediaService.aiUpscale(img).catch((e) => e);
    expect(wrong).toMatchObject({ setup: true, message: expect.stringContaining('API key not valid') });
    global.fetch = jest.fn(async () => new Response(JSON.stringify({ status: 'completed' }))) as typeof fetch;
    await expect(MediaService.aiUpscale(img)).rejects.toBeInstanceOf(ImageAiSkipped);
  });

  it('drops a result that is another picture or another shape', async () => {
    const make = (width: number, height: number, background: string) =>
      sharp({ create: { width, height, channels: 3, background } })
        .png()
        .toBuffer();
    const img = await make(60, 40, '#336699');
    global.fetch = jest.fn(async () => answer(await make(600, 400, '#ffffff'))) as typeof fetch;
    await expect(MediaService.aiUpscale(img)).rejects.toThrow('changed the picture');
    global.fetch = jest.fn(async () => answer(await make(400, 400, '#336699'))) as typeof fetch;
    await expect(MediaService.aiUpscale(img)).rejects.toThrow('changed the picture');
  });

  it('shows the clearer photo, keeps the plain sizes, and leaves sharp photos alone', async () => {
    const photoOf = (width: number) =>
      sharp({ create: { width, height: (width * 2) / 3, channels: 3, background: '#336699' } })
        .jpeg()
        .toBuffer();
    const files = new Map<string, Buffer>([['p/a.jpg', await photoOf(600)]]);
    const storage = {
      getBuffer: jest.fn(async (_b: string, k: string) => files.get(k)!),
      put: jest.fn(async (_b: string, k: string, body: Buffer) => (files.set(k, body), k)),
      remove: jest.fn(async (_b: string, k: string) => void files.delete(k)),
    };
    const photo: Record<string, unknown> = { id: 'p1', key: 'p/a.jpg', school: { slug: 'lakeview' } };
    const updateMany = jest.fn(async ({ data }: { data: object }) => {
      Object.assign(photo, data);
      return { count: 1 };
    });
    const prisma = {
      photo: {
        findUnique: jest.fn(async () => ({ ...photo })),
        update: jest.fn(async ({ data }: { data: object }) => Object.assign(photo, data)),
        updateMany,
      },
    };
    const audit = { revalidate: jest.fn() };
    const media = new MediaService(prisma as never, storage as never, audit as never);
    const big = await photoOf(2400);
    global.fetch = jest.fn(async () => answer(big)) as typeof fetch;

    expect(await media.photoVariants('p1')).toBe(true);
    await media.photoAi('p1');
    expect(photo.variants).toEqual({
      sm: 'p/a-ai-sm.webp',
      md: 'p/a-ai-md.webp',
      lg: 'p/a-ai-lg.webp',
      plainSm: 'p/a-sm.webp',
      plainMd: 'p/a-md.webp',
      plainLg: 'p/a-lg.webp',
    });
    expect((await sharp(files.get('p/a-ai-lg.webp')!).metadata()).width).toBe(1600);
    expect(audit.revalidate).toHaveBeenCalledWith(['school:lakeview', 'listings']);

    // Done once only: a second run does not pay for it again.
    await media.photoAi('p1');
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // Deleted while Gemini worked: no file stays behind.
    photo.variants = { sm: 'p/a-sm.webp', md: 'p/a-md.webp', lg: 'p/a-lg.webp' };
    updateMany.mockResolvedValueOnce({ count: 0 });
    await media.photoAi('p1');
    expect([...files.keys()].some((k) => k.includes('-ai-'))).toBe(false);

    // Every photo goes to the AI, also a large one. It is sent smaller, and a sharp one stays as the school sent it.
    const sharpOne = readFileSync(path.join(__dirname, '../../scripts/demo-photos/pupils-outside.jpg'));
    const blurred = await sharp(sharpOne).blur(3).jpeg().toBuffer();
    let sentWidth = 0;
    global.fetch = jest.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const sent = Buffer.from(JSON.parse(init!.body as string).input[0].data, 'base64');
      sentWidth = (await sharp(sent).metadata()).width;
      return answer(sharpOne);
    }) as typeof fetch;
    files.set('p/a.jpg', await sharp(blurred).resize(2000).jpeg().toBuffer());
    expect(await media.photoVariants('p1')).toBe(true);
    await media.photoAi('p1');
    expect(sentWidth).toBe(1200);
    expect(photo.variants).toMatchObject({ lg: 'p/a-ai-lg.webp', plainLg: 'p/a-lg.webp' });

    files.set('p/a.jpg', await sharp(sharpOne).resize(2000).jpeg().toBuffer());
    await media.photoVariants('p1');
    await media.photoAi('p1');
    expect(photo.variants).toEqual({ sm: 'p/a-sm.webp', md: 'p/a-md.webp', lg: 'p/a-lg.webp' });

    files.set('p/a.jpg', await photoOf(150));
    expect(await media.photoVariants('p1')).toBe(false);
    files.set('p/a.jpg', await photoOf(600));
    env.GEMINI_API_KEY = '';
    expect(await media.photoVariants('p1')).toBe(false);
  });

  it('tells the clearer of two copies of a photo, also when the other is dark and noisy', async () => {
    const clear = readFileSync(path.join(__dirname, '../../scripts/demo-photos/classroom-chairs.jpg'));
    const noise = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: '#808080',
        noise: { type: 'gaussian', mean: 128, sigma: 12 },
      },
    })
      .png()
      .toBuffer();
    const night = await sharp(clear)
      .blur(2)
      .composite([{ input: noise, blend: 'soft-light' }])
      .jpeg()
      .toBuffer();
    expect(await moreDetail(clear, night)).toBe(true);
    expect(await moreDetail(night, clear)).toBe(false);
    expect(await moreDetail(clear, clear)).toBe(false);
  });

  it('sends every logo to the AI, and keeps a large one when the AI shows no more than it', async () => {
    const files = new Map<string, Buffer>([['s/a.png', await logoPng(2000)]]);
    const storage = {
      getBuffer: jest.fn(async (_b: string, k: string) => files.get(k)!),
      put: jest.fn(async (_b: string, k: string, body: Buffer) => (files.set(k, body), k)),
      remove: jest.fn(async (_b: string, k: string) => void files.delete(k)),
    };
    const updateMany = jest.fn();
    const media = new MediaService({ school: { updateMany } } as never, storage as never, {} as never);
    const { key, aiFrom } = await media.logo('s/a.png');
    expect({ key, aiFrom }).toEqual({ key: 's/a-clean.webp', aiFrom: 's/a.png' });
    const same = files.get('s/a.png')!;
    global.fetch = jest.fn(async () => answer(same)) as typeof fetch;
    await media.logoAi({ kind: 'school', id: 's1', clean: key, original: aiFrom! });
    expect(updateMany).not.toHaveBeenCalled();
    expect([...files.keys()]).toEqual(['s/a-clean.webp']);

    // A logo from before the AI: the plain file is the only one, so it must stay.
    await media.logoAi({ kind: 'school', id: 's1', clean: key, original: key });
    expect([...files.keys()]).toEqual(['s/a-clean.webp']);
  });

  it('finds the pictures from before the AI, except those a school set back to its own', async () => {
    const v = { sm: 'a', md: 'b', lg: 'c' };
    const prisma = {
      auditLog: {
        findMany: async () => [
          { action: 'photo_use_original', entityId: 's1', after: { photoId: 'own' } },
          { action: 'logo_use_original', entityId: 's2', after: {} },
        ],
      },
      photo: {
        findMany: async () => [
          { id: 'old', width: 2000, height: 1000, variants: v },
          { id: 'own', width: 2000, height: 1000, variants: v },
          { id: 'done', width: 2000, height: 1000, variants: { ...v, plainLg: 'd' } },
          { id: 'tiny', width: 200, height: 100, variants: v },
          { id: 'not-ready', width: null, height: null, variants: null },
        ],
      },
      school: {
        findMany: async () => [
          { id: 's1', logoKey: 'x-clean.webp' },
          { id: 's2', logoKey: 'y-clean.webp' },
        ],
      },
      institution: { findMany: async () => [] },
    };
    const media = new MediaService(prisma as never, {} as never, {} as never);
    expect(await media.aiOld()).toEqual({
      photos: ['old'],
      logos: [{ kind: 'school', id: 's1', clean: 'x-clean.webp', original: 'x-clean.webp' }],
    });
  });

  it('swaps the logo only if the school did not change it meanwhile', async () => {
    const big = await logoPng(1024);
    global.fetch = jest.fn(async () => answer(big)) as typeof fetch;
    const files = new Map<string, Buffer>([['schools/s1/logo/a.png', await logoPng(64)]]);
    const storage = {
      getBuffer: jest.fn(async (_b: string, k: string) => files.get(k)!),
      put: jest.fn(async (_b: string, k: string, body: Buffer) => void files.set(k, body)),
      remove: jest.fn(async (_b: string, k: string) => void files.delete(k)),
    };
    const updateMany = jest.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const prisma = {
      school: { updateMany, findUnique: jest.fn(async () => ({ slug: 'lakeview' })) },
    };
    const audit = { revalidate: jest.fn() };
    const media = new MediaService(prisma as never, storage as never, audit as never);
    const job = {
      kind: 'school' as const,
      id: 's1',
      clean: 'schools/s1/logo/a-clean.webp',
      original: 'schools/s1/logo/a.png',
    };

    await media.logoAi(job);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: 's1', logoKey: 'schools/s1/logo/a-clean.webp' },
      data: { logoKey: 'schools/s1/logo/a-ai.webp' },
    });
    expect(files.has('schools/s1/logo/a-ai.webp')).toBe(true);
    expect(files.has('schools/s1/logo/a.png')).toBe(false);
    expect(audit.revalidate).toHaveBeenCalledWith(['school:lakeview', 'listings']);

    // Replaced meanwhile: the AI file is thrown away and nothing is revalidated.
    files.set('schools/s1/logo/a.png', await logoPng(64));
    audit.revalidate.mockClear();
    await media.logoAi(job);
    expect(files.has('schools/s1/logo/a-ai.webp')).toBe(false);
    expect(audit.revalidate).not.toHaveBeenCalled();
  });
});
