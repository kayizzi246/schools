import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import type { PrismaService } from '../prisma/prisma.service';
import type { StorageService } from '../storage/storage.service';
import { MediaService } from './media.service';

/** A PDF whose first page links to every other page, like a table of contents. */
async function book(pages: number) {
  const doc = await PDFDocument.create();
  const all = Array.from({ length: pages }, (_, i) => {
    const p = doc.addPage([300, 300]);
    p.drawText(`SECRET-${i + 1}`);
    return p;
  });
  const links = all
    .slice(1)
    .map((p) =>
      doc.context.register(
        doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 50, 50], Dest: [p.ref, 'Fit'] }),
      ),
    );
  all[0]!.node.set(PDFName.of('Annots'), doc.context.obj(links));
  return Buffer.from(await doc.save());
}

/** Every text drawn anywhere in the file, on a page or not. */
async function texts(file: Buffer) {
  const doc = await PDFDocument.load(file);
  return doc.context
    .enumerateIndirectObjects()
    .flatMap(([, o]) =>
      o instanceof PDFRawStream ? [Buffer.from(decodePDFRawStream(o).decode()).toString('latin1')] : [],
    )
    .join('\n');
}

async function preview(pages: number) {
  const put: Buffer[] = [];
  const updates: { previewKey: string | null }[] = [];
  const prisma = {
    material: {
      findUnique: async () => ({
        id: 'm',
        title: 'T',
        fileKey: 'k',
        fileMime: 'application/pdf',
        previewKey: 'old',
      }),
      update: async (a: { data: { previewKey: string | null } }) => updates.push(a.data),
    },
  };
  const removed: string[] = [];
  const storage = {
    getBuffer: async () => book(pages),
    put: async (_b: string, _k: string, body: Buffer) => put.push(body),
    remove: async (_b: string, k: string) => removed.push(k),
  };
  const Service = MediaService as unknown as new (...a: unknown[]) => MediaService;
  const svc = new Service(prisma as unknown as PrismaService, storage as unknown as StorageService);
  // The order of the other parts does not matter here: only these two are used.
  Object.assign(svc, { prisma, storage });
  await svc.materialPreview('m');
  return { file: put[0], updates, removed };
}

const hex = (s: string) => Buffer.from(s).toString('hex').toUpperCase();

describe('preview of a paid PDF', () => {
  it('holds only the pages it shows, also when they link to the rest', async () => {
    const { file, removed } = await preview(9);
    const doc = await PDFDocument.load(file!);
    expect(doc.getPageCount()).toBe(3);
    const t = await texts(file!);
    for (let i = 1; i <= 9; i++)
      expect([i, t.includes(`SECRET-${i}`) || t.includes(hex(`SECRET-${i}`))]).toEqual([i, i <= 3]);
    expect(removed).toEqual(['old']);
  });
  it('shows one page of a short file, and nothing of a one-page file', async () => {
    expect((await PDFDocument.load((await preview(3)).file!)).getPageCount()).toBe(1);
    const one = await preview(1);
    expect(one.file).toBeUndefined();
    expect(one.updates[0]!.previewKey).toBeNull();
  });
});
