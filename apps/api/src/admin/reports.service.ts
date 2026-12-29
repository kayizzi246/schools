import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { TIMEZONE, formatUGX } from '@edu/shared';
import { PrismaService } from '../prisma/prisma.service';

export const REPORTS = [
  'listings',
  'enquiries',
  'sales',
  'payouts',
  'searches',
  'subscriptions',
  'reconciliation',
] as const;
export type ReportName = (typeof REPORTS)[number];
type Cell = string | number | null;
interface Table {
  title: string;
  columns: string[];
  rows: Cell[][];
  /** Column indexes holding UGX amounts (formatted in the PDF, summed in the total row). */
  money?: number[];
}

const kampala = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, dateStyle: 'short', timeStyle: 'short' }).format(
        d,
      )
    : '';

/** Admin reports as CSV (Excel-friendly) or a printable PDF. Dates are shown in Africa/Kampala time. */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async build(name: ReportName, from: Date, to: Date): Promise<Table> {
    if (to < from) throw new BadRequestException('"To" must be after "From"');
    const range = { gte: from, lt: to };
    switch (name) {
      case 'listings': {
        const [s, i] = await Promise.all([
          this.prisma.school.findMany({
            where: { createdAt: range },
            include: { district: true },
            orderBy: { createdAt: 'asc' },
          }),
          this.prisma.institution.findMany({
            where: { createdAt: range },
            include: { district: true },
            orderBy: { createdAt: 'asc' },
          }),
        ]);
        const stats = await this.prisma.dailyStat.groupBy({
          by: ['targetId'],
          where: { targetId: { in: [...s, ...i].map((x) => x.id) } },
          _sum: { views: true, clicks: true, enquiries: true },
        });
        const numbers = (id: string) => {
          const t = stats.find((x) => x.targetId === id)?._sum;
          return [t?.views ?? 0, t?.clicks ?? 0, t?.enquiries ?? 0];
        };
        return {
          title: 'New listings',
          columns: [
            'Created',
            'Type',
            'Name',
            'District',
            'Status',
            'Plan',
            'Rating',
            'Reviews',
            'Views',
            'Calls & WhatsApp',
            'Messages',
          ],
          rows: [
            ...s.map((x) => [
              kampala(x.createdAt),
              'School',
              x.name,
              x.district.name,
              x.status,
              x.planCode,
              x.avgRating,
              x.reviewCount,
              ...numbers(x.id),
            ]),
            ...i.map((x) => [
              kampala(x.createdAt),
              'Institution',
              x.name,
              x.district.name,
              x.status,
              x.planCode,
              x.avgRating,
              x.reviewCount,
              ...numbers(x.id),
            ]),
          ],
        };
      }
      case 'enquiries': {
        const rows = await this.prisma.enquiry.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'asc' },
          include: {
            school: { select: { name: true } },
            institution: { select: { name: true } },
            programme: { select: { name: true } },
          },
        });
        return {
          title: 'Enquiries',
          columns: ['Date', 'To', 'About', 'Status', 'First reply (min)'],
          rows: rows.map((e) => [
            kampala(e.createdAt),
            e.school?.name ?? e.institution?.name ?? '',
            e.programme?.name ?? e.classLabel ?? '',
            e.status,
            e.firstResponseAt
              ? Math.round((e.firstResponseAt.getTime() - e.createdAt.getTime()) / 60000)
              : null,
          ]),
        };
      }
      case 'sales': {
        const rows = await this.prisma.earning.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'asc' },
          include: {
            material: { select: { title: true } },
            provider: { select: { displayName: true } },
            order: { select: { merchantRef: true } },
          },
        });
        return {
          title: 'Material sales',
          columns: [
            'Date',
            'Order',
            'Material',
            'Provider',
            'Price',
            'Commission',
            'Payment fee',
            'Provider earns',
          ],
          rows: rows.map((e) => [
            kampala(e.createdAt),
            e.order.merchantRef,
            e.material.title,
            e.provider.displayName,
            e.grossUGX,
            e.commissionUGX,
            e.feeUGX,
            e.netUGX,
          ]),
          money: [4, 5, 6, 7],
        };
      }
      case 'payouts': {
        const rows = await this.prisma.payout.findMany({
          where: { requestedAt: range },
          orderBy: { requestedAt: 'asc' },
          include: { provider: { select: { displayName: true } } },
        });
        return {
          title: 'Payouts',
          columns: ['Requested', 'Provider', 'Method', 'Number', 'Status', 'Paid', 'Reference', 'Amount'],
          rows: rows.map((p) => [
            kampala(p.requestedAt),
            p.provider.displayName,
            p.method,
            p.number,
            p.status,
            kampala(p.paidAt),
            p.reference,
            p.amountUGX,
          ]),
          money: [7],
        };
      }
      case 'reconciliation': {
        // Every payment in the period next to its order and the earnings it created. "Check" flags anything odd.
        const pays = await this.prisma.payment.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'asc' },
          include: { order: { include: { earnings: true, items: true } } },
        });
        return {
          title: 'Payment reconciliation',
          columns: [
            'Created',
            'Reference',
            'Type',
            'Payment status',
            'Order status',
            'Method',
            'Pesapal code',
            'Order total',
            'Paid amount',
            'Earnings gross',
            'Commission',
            'Fee',
            'Provider net',
            'Check',
          ],
          rows: pays.map((p) => {
            const e = p.order.earnings;
            const sum = (k: 'grossUGX' | 'commissionUGX' | 'feeUGX' | 'netUGX') =>
              e.reduce((t, x) => t + x[k], 0);
            const problems: string[] = [];
            if (p.amountUGX !== p.order.totalUGX) problems.push('amount differs from order');
            if (p.status === 'COMPLETED' && p.order.status !== 'PAID')
              problems.push('paid but order not marked paid');
            if (p.status === 'COMPLETED' && p.order.type === 'MATERIALS' && e.length !== p.order.items.length)
              problems.push('missing earnings');
            if (
              p.status === 'COMPLETED' &&
              p.order.type === 'MATERIALS' &&
              sum('grossUGX') !== p.order.totalUGX
            )
              problems.push('earnings ≠ total');
            if (p.status === 'REVERSED') problems.push('reversed, follow up');
            if (p.status === 'INVALID') problems.push('invalid / amount mismatch');
            return [
              kampala(p.createdAt),
              p.merchantRef,
              p.order.type,
              p.status,
              p.order.status,
              p.method,
              p.confirmationCode,
              p.order.totalUGX,
              p.status === 'COMPLETED' ? p.amountUGX : 0,
              sum('grossUGX'),
              sum('commissionUGX'),
              sum('feeUGX'),
              sum('netUGX'),
              problems.join('; ') || 'OK',
            ];
          }),
          money: [7, 8, 9, 10, 11, 12],
        };
      }
      case 'subscriptions': {
        const rows = await this.prisma.order.findMany({
          where: { type: 'SUBSCRIPTION', status: 'PAID', paidAt: range },
          orderBy: { paidAt: 'asc' },
          include: {
            subscription: {
              include: {
                plan: true,
                school: { select: { name: true } },
                institution: { select: { name: true } },
              },
            },
          },
        });
        return {
          title: 'Subscription payments',
          columns: ['Paid', 'Reference', 'Listing', 'Plan', 'Amount'],
          rows: rows.map((o) => [
            kampala(o.paidAt),
            o.merchantRef,
            o.subscription?.school?.name ?? o.subscription?.institution?.name ?? '',
            o.subscription?.plan.name ?? '',
            o.totalUGX,
          ]),
          money: [4],
        };
      }
      case 'searches': {
        const rows = await this.prisma.$queryRaw<
          { query: string; category: string; searches: number; zero: number; clicks: number }[]
        >`
          SELECT lower(trim(query)) query, category, count(*)::int searches, count(*) FILTER (WHERE "resultsCount" = 0)::int zero, count("clickedId")::int clicks
            FROM "SearchLog" WHERE "createdAt" >= ${from} AND "createdAt" < ${to} AND query IS NOT NULL AND trim(query) <> ''
           GROUP BY 1, 2 ORDER BY searches DESC LIMIT 500`;
        return {
          title: 'Searches',
          columns: ['Query', 'Category', 'Searches', 'Zero results', 'Clicks'],
          rows: rows.map((r) => [r.query, r.category, r.searches, r.zero, r.clicks]),
        };
      }
    }
  }

  /** CSV with a UTF-8 BOM so Excel opens accents correctly; cells that look like formulas are neutralised. */
  csv(t: Table) {
    const esc = (v: Cell) => {
      if (v === null || v === undefined) return '';
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s) && typeof v === 'string') s = `'${s}`;
      return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return '\uFEFF' + [t.columns, ...t.rows].map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
  }

  async pdf(t: Table, from: Date, to: Date) {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const navy = rgb(0.035, 0.118, 0.424); // #0b4a2d
    const W = 842;
    const H = 595; // A4 landscape
    const margin = 36;
    const colW = (W - margin * 2) / t.columns.length;
    let page: PDFPage = doc.addPage([W, H]);
    let y = H - margin;
    const fit = (s: string, f: PDFFont, size: number, width: number) => {
      let out = s;
      while (out.length > 1 && f.widthOfTextAtSize(out, size) > width - 6) out = out.slice(0, -2);
      return out === s ? s : `${out}…`;
    };
    // Standard PDF fonts cannot encode every character; keep printable Latin-1 only.
    const clean = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
    const cell = (v: Cell, i: number) =>
      v === null || v === undefined
        ? ''
        : t.money?.includes(i) && typeof v === 'number'
          ? formatUGX(v)
          : String(v);
    const header = () => {
      page.drawText(clean(`${t.title}: ${kampala(from)} to ${kampala(to)}`), {
        x: margin,
        y,
        size: 14,
        font: bold,
        color: navy,
      });
      y -= 22;
      page.drawRectangle({ x: margin, y: y - 4, width: W - margin * 2, height: 16, color: navy });
      t.columns.forEach((c, i) =>
        page.drawText(fit(clean(c), bold, 8, colW), {
          x: margin + i * colW + 3,
          y,
          size: 8,
          font: bold,
          color: rgb(1, 1, 1),
        }),
      );
      y -= 18;
    };
    header();
    const totals = t.money?.length
      ? t.columns.map((_, i) =>
          t.money!.includes(i) ? t.rows.reduce((a, r) => a + (Number(r[i]) || 0), 0) : null,
        )
      : null;
    for (const row of [...t.rows, ...(totals ? [totals.map((v, i) => (i === 0 ? 'TOTAL' : v))] : [])]) {
      if (y < margin + 20) {
        page = doc.addPage([W, H]);
        y = H - margin;
        header();
      }
      const isTotal = row[0] === 'TOTAL';
      row.forEach((v, i) =>
        page.drawText(fit(clean(cell(v, i)), isTotal ? bold : font, 8, colW), {
          x: margin + i * colW + 3,
          y,
          size: 8,
          font: isTotal ? bold : font,
        }),
      );
      y -= 13;
    }
    doc.getPages().forEach((p, i, all) =>
      p.drawText(`Page ${i + 1} of ${all.length} · ${t.rows.length} rows`, {
        x: margin,
        y: 16,
        size: 7,
        font,
        color: rgb(0.36, 0.4, 0.45),
      }),
    );
    return Buffer.from(await doc.save());
  }
}
