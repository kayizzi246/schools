import sharp from 'sharp';
import { OldSiteImportService } from './old-site-import.service';

const picture = async () =>
  (
    await sharp({ create: { width: 60, height: 60, channels: 3, background: '#1d6b37' } })
      .png()
      .toBuffer()
  ).toString('base64');

function setUp(school: object | null) {
  const prisma = {
    school: {
      findUnique: jest.fn().mockResolvedValue(school),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const storage = { put: jest.fn() };
  const media = { logo: jest.fn().mockResolvedValue({ key: 'clean.webp', aiFrom: 'raw.png' }) };
  const queue = { logoAi: jest.fn(), photo: jest.fn() };
  const service = new OldSiteImportService(
    prisma as never,
    { revalidate: jest.fn() } as never,
    storage as never,
    media as never,
    queue as never,
    {} as never,
  );
  const run = (logo: string) =>
    (service as unknown as { ownSites(l: object[]): Promise<void> }).ownSites([{ slug: 'x', web: { logo } }]);
  return { prisma, storage, queue, run };
}
const none = { photos: 0, facilities: 0, memberships: 0 };

describe('logo from the own website of a school', () => {
  it('is saved on a school without a logo', async () => {
    const t = setUp({ id: 's1', logoKey: null, _count: none });
    await t.run(await picture());
    expect(t.prisma.school.updateMany).toHaveBeenCalledWith({
      where: { id: 's1', logoKey: null },
      data: { logoKey: 'clean.webp' },
    });
    expect(t.queue.logoAi).toHaveBeenCalled();
  });
  it('never replaces a logo or touches a school with its own team', async () => {
    for (const s of [
      { id: 's1', logoKey: 'own.webp', _count: none },
      { id: 's1', logoKey: null, _count: { ...none, memberships: 1 } },
    ]) {
      const t = setUp(s);
      await t.run(await picture());
      expect(t.storage.put).not.toHaveBeenCalled();
    }
  });
  it('skips a file that is not a picture', async () => {
    const t = setUp({ id: 's1', logoKey: null, _count: none });
    await t.run(Buffer.from('<html>').toString('base64'));
    expect(t.prisma.school.updateMany).not.toHaveBeenCalled();
  });
});
