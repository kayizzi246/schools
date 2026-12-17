import sharp from 'sharp';
import { env } from '../config/env';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ImageAiSkipped, moreDetail, samePicture } from './image-ai';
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

describe('AI upscaling', () => {
  jest.setTimeout(120_000); // real pictures, slow on a busy computer
  const mode = env.QUEUE_MODE;
  /** The model is slow: these tests put a picture in its place. One test below runs the real one. */
  const answer = (picture: Buffer) => jest.spyOn(MediaService, 'aiUpscale').mockResolvedValue(picture);
  beforeEach(() => {
    env.QUEUE_MODE = 'redis';
  });
  afterEach(() => {
    jest.restoreAllMocks();
    env.QUEUE_MODE = mode;
  });

  it('runs the real model: 4 times larger, and more detail in a blurred photo', async () => {
    const photo = readFileSync(path.join(__dirname, '../../scripts/demo-photos/classroom-chairs.jpg'));
    const small = await sharp(await sharp(photo).resize(240).toBuffer())
      .blur(0.8)
      .jpeg()
      .toBuffer();
    const out = await MediaService.aiUpscale(small);
    expect((await sharp(out).metadata()).width).toBe(960);
    expect(await moreDetail(out, small)).toBe(true);
    // A transparent logo gets a white background, as the logos are shown on white.
    const clear = await sharp({ create: { width: 40, height: 40, channels: 4, background: '#00000000' } })
      .png()
      .toBuffer();
    expect((await sharp(await MediaService.aiUpscale(clear)).stats()).channels[0]!.mean).toBeGreaterThan(245);
  });

  it('knows a result that is another picture or another shape', async () => {
    const make = (width: number, height: number, background: string) =>
      sharp({ create: { width, height, channels: 3, background } })
        .png()
        .toBuffer();
    const img = await make(60, 40, '#336699');
    expect(await samePicture(img, await make(600, 400, '#336699'))).toBe(true);
    expect(await samePicture(img, await make(600, 400, '#ffffff'))).toBe(false);
    expect(await samePicture(img, await make(400, 400, '#336699'))).toBe(false);
  });

  it('keeps the upload when the AI changed the picture, and tries again after a crash', async () => {
    const storage = { getBuffer: async () => logoPng(64), remove: jest.fn(), put: jest.fn() };
    const media = new MediaService({} as never, storage as never, {} as never);
    const job = { kind: 'school' as const, id: 's1', clean: 'a-clean.webp', original: 'a.png' };
    const ai = jest.spyOn(MediaService, 'aiUpscale');
    ai.mockRejectedValueOnce(new Error('the AI stopped (SIGKILL)'));
    await expect(media.logoAi(job)).rejects.toThrow('stopped'); // the queue runs it again
    ai.mockRejectedValueOnce(new ImageAiSkipped('changed'));
    await media.logoAi(job);
    expect(storage.put).not.toHaveBeenCalled();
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
    const ai = answer(big);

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

    // Done once only: a second run does not do it again.
    await media.photoAi('p1');
    expect(ai).toHaveBeenCalledTimes(1);

    // Deleted while the AI worked: no file stays behind.
    photo.variants = { sm: 'p/a-sm.webp', md: 'p/a-md.webp', lg: 'p/a-lg.webp' };
    updateMany.mockResolvedValueOnce({ count: 0 });
    await media.photoAi('p1');
    expect([...files.keys()].some((k) => k.includes('-ai-'))).toBe(false);

    // Every photo goes to the AI, also a large one. A sharp one stays as the school sent it.
    const sharpOne = readFileSync(path.join(__dirname, '../../scripts/demo-photos/pupils-outside.jpg'));
    const blurred = await sharp(sharpOne).blur(3).jpeg().toBuffer();
    answer(sharpOne);
    files.set('p/a.jpg', await sharp(blurred).resize(2000).jpeg().toBuffer());
    expect(await media.photoVariants('p1')).toBe(true);
    await media.photoAi('p1');
    expect(photo.variants).toMatchObject({ lg: 'p/a-ai-lg.webp', plainLg: 'p/a-lg.webp' });

    files.set('p/a.jpg', await sharp(sharpOne).resize(2000).jpeg().toBuffer());
    await media.photoVariants('p1');
    await media.photoAi('p1');
    expect(photo.variants).toEqual({ sm: 'p/a-sm.webp', md: 'p/a-md.webp', lg: 'p/a-lg.webp' });

    files.set('p/a.jpg', await photoOf(150));
    expect(await media.photoVariants('p1')).toBe(false);
    files.set('p/a.jpg', await photoOf(600));
    env.QUEUE_MODE = 'inline';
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
    answer(same);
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
    answer(big);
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
