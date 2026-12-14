import sharp from 'sharp';
import { env } from '../config/env';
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

  it('marks only small logos for AI upscaling', async () => {
    expect(await MediaService.isSmallLogo(await logoPng(64))).toBe(true);
    expect(await MediaService.isSmallLogo(await logoPng(2000))).toBe(false);
  });
});

describe('AI upscaling (Replicate)', () => {
  const realFetch = global.fetch;
  const token = env.REPLICATE_API_TOKEN;
  afterEach(() => {
    global.fetch = realFetch;
    env.REPLICATE_API_TOKEN = token;
  });

  it('sends the logo and returns the upscaled picture', async () => {
    env.REPLICATE_API_TOKEN = 'test-token';
    const big = await logoPng(256);
    const calls: { url: string; body?: string }[] = [];
    global.fetch = jest.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: init?.body as string | undefined });
      if (String(url).includes('api.replicate.com'))
        return new Response(JSON.stringify({ status: 'succeeded', output: 'https://files.example/out.png' }));
      return new Response(new Uint8Array(big));
    }) as typeof fetch;
    const out = await MediaService.aiUpscale(await logoPng(64));
    expect(out.equals(big)).toBe(true);
    const sent = JSON.parse(calls[0]!.body!) as { version: string; input: { image: string; scale: number } };
    expect(sent.version).toMatch(/^[0-9a-f]{64}$/);
    expect(sent.input.image.startsWith('data:image/png;base64,')).toBe(true);
    expect(sent.input.scale).toBe(4);
  });

  it('fails clearly when the prediction fails (the sharp logo stays)', async () => {
    env.REPLICATE_API_TOKEN = 'test-token';
    global.fetch = jest.fn(
      async () => new Response(JSON.stringify({ status: 'failed', error: 'out of credit' })),
    ) as typeof fetch;
    await expect(MediaService.aiUpscale(await logoPng(64))).rejects.toThrow('out of credit');
  });

  it('swaps the logo only if the school did not change it meanwhile', async () => {
    env.REPLICATE_API_TOKEN = 'test-token';
    const big = await logoPng(1024);
    global.fetch = jest.fn(async (url: string | URL | Request) =>
      String(url).includes('api.replicate.com')
        ? new Response(JSON.stringify({ status: 'succeeded', output: 'https://files.example/out.png' }))
        : new Response(new Uint8Array(big)),
    ) as typeof fetch;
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
