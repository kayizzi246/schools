// Removes the demo data (packages/db/prisma/seed.ts) and nothing else (owner, 2026-12-28).
//   node scripts/remove-demo.cjs --dry-run   only says what it would remove
//   node scripts/remove-demo.cjs             removes it
//   --once: used by release.cjs on every deploy; does nothing after it has run once
//
// Demo rows are known by the marks the seed gives them, two at a time, never by name alone:
//   schools: registration number of the seed + an example.ug e-mail or the seed's own web address
//   institutions: accreditation number of the seed + an example.ac.ug e-mail or the seed's web address
//   e-learning: the seed's own sentence in the description and no file behind it
//   logins: the phone numbers of the seed + its name or its demo.ug e-mail
// Kept: e-learning somebody paid for (taken offline instead), and the demo super admin while there is no other one.
// All in one transaction: either everything goes or nothing. The mark "demo.removed" stops the demo seed for good.
const { createPrismaClient } = require('@edu/db');

const DRY = process.argv.includes('--dry-run');
const ONCE = process.argv.includes('--once');
const MARK = 'demo.removed';

const SCHOOLS =
  'lakeview hillcrest greenfields sunrise mustard-seed victory bright-future st-agnes st-lawrence kings-way pearl crane excel rainbow hope galaxy cornerstone valley-view heritage mount-zion riverside golden-gate unity shining-star nile-view emerald tower-hill faith morning-star summit'.split(' ');
const INSTITUTIONS = [
  'lakeside-university',
  'great-lakes-university-of-science-technology',
  'eastern-nile-university',
  'kampala-institute-of-business',
  'mukono-college-of-health-sciences',
  'wakiso-teachers-college',
  'uganda-technical-vocational-institute',
  'pearl-institute-of-ict',
];
const MATERIAL_TEXT =
  'Clear, well-organised material prepared by an experienced teacher, aligned to the current syllabus.';
const LOGINS = {
  '+256700000001': 'Grace Namuli',
  '+256700000002': 'Brian Okello',
  '+256700000003': 'Sarah Nakato (Lakeview Admin)',
  '+256700000004': 'Joseph Mukasa (Lakeview Staff)',
  '+256700000005': 'Dr. Ruth Achieng (LSU Admissions)',
  '+256700000006': 'Paul Ssemanda (LSU Staff)',
  '+256700000007': 'Mr. Daniel Kato',
  '+256700000008': 'Pearl Learning Publishers',
  '+256700000009': 'Moses Tumusiime (Moderator)',
  '+256700000010': 'Platform Admin',
  ...Object.fromEntries([...Array(8)].map((_, k) => [`+25670110000${k}`, `Parent ${k + 1}`])),
};
const REG = new Set(SCHOOLS.map((_, i) => `ME/P/${10000 + i * 31}`));
const ACC = /^NCHE\/(UNI|COL|TEC)\/2\d\d$/;

const demoSchool = (s) =>
  REG.has(s.registrationNo) &&
  (/@[a-z0-9-]+\.example\.ug$/.test(s.email ?? '') || SCHOOLS.some((n) => s.slug.startsWith(`${n}-`)));
const demoInstitution = (s) =>
  ACC.test(s.accreditationNo ?? '') &&
  (/\.example\.ac\.ug$/.test(s.email ?? '') || INSTITUTIONS.includes(s.slug));

/** The demo pictures in the public bucket, all under demo/. */
async function removeFiles() {
  const { S3Client, ListObjectsV2Command, DeleteObjectCommand } = require('@aws-sdk/client-s3');
  const env = process.env;
  const s3 = new S3Client({
    region: env.S3_REGION || 'us-east-1',
    endpoint: env.S3_INTERNAL_ENDPOINT || env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_INTERNAL_ENDPOINT) || env.S3_FORCE_PATH_STYLE === 'true',
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  const Bucket = env.S3_BUCKET_PUBLIC || 'edu-public';
  const keys = [];
  let ContinuationToken;
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: 'demo/', ContinuationToken }));
    keys.push(...(r.Contents ?? []).map((o) => o.Key));
    ContinuationToken = r.NextContinuationToken;
  } while (ContinuationToken);
  for (const Key of keys) await s3.send(new DeleteObjectCommand({ Bucket, Key }));
  return keys.length;
}

async function main() {
  const prisma = createPrismaClient();
  try {
    if (ONCE && (await prisma.setting.findUnique({ where: { key: MARK } }))) return;

    const schools = (
      await prisma.school.findMany({
        where: { registrationNo: { startsWith: 'ME/P/' } },
        select: { id: true, slug: true, email: true, registrationNo: true },
      })
    ).filter(demoSchool);
    const institutions = (
      await prisma.institution.findMany({
        where: { accreditationNo: { startsWith: 'NCHE/' } },
        select: { id: true, slug: true, email: true, accreditationNo: true, programmes: { select: { id: true } } },
      })
    ).filter(demoInstitution);
    const materials = await prisma.material.findMany({
      where: { fileKey: null, description: { endsWith: MATERIAL_TEXT } },
      select: { id: true, _count: { select: { orderItems: { where: { order: { status: 'PAID' } } } } } },
    });
    let users = (
      await prisma.user.findMany({
        where: { phone: { in: Object.keys(LOGINS) } },
        select: { id: true, phone: true, name: true, email: true, role: true },
      })
    ).filter((u) => u.name === LOGINS[u.phone] || /@demo\.ug$/.test(u.email ?? ''));
    const otherAdmins = await prisma.user.count({
      where: { role: 'SUPER_ADMIN', status: 'ACTIVE', id: { notIn: users.map((u) => u.id) } },
    });
    if (!otherAdmins) {
      users = users.filter((u) => u.role !== 'SUPER_ADMIN');
      console.log('No other super admin: the demo super admin stays, so somebody can still log in.');
    }
    // Money is never deleted: whoever paid, or was paid, stays (the login is closed).
    const paid = new Set(
      (
        await prisma.order.findMany({
          where: { status: 'PAID', userId: { in: users.map((u) => u.id) } },
          select: { userId: true },
        })
      ).map((o) => o.userId),
    );

    const S = schools.map((s) => s.id);
    const I = institutions.map((s) => s.id);
    const P = institutions.flatMap((s) => s.programmes.map((p) => p.id));
    const sold = materials.filter((m) => m._count.orderItems).map((m) => m.id);
    const M = materials.filter((m) => !m._count.orderItems).map((m) => m.id);
    const U = users.filter((u) => !paid.has(u.id)).map((u) => u.id);
    const closed = users.filter((u) => paid.has(u.id)).map((u) => u.id);
    console.log(
      `Demo data: ${S.length} schools, ${I.length} institutions, ${P.length} courses, ${M.length} e-learning items ` +
        `(${sold.length} sold ones go offline), ${U.length} logins (${closed.length} with payments are closed).`,
    );
    if (DRY) return;

    const T = [...S, ...I, ...P, ...M];
    await prisma.$transaction(
      async (tx) => {
        const inn = (l) => ({ in: l });
        // E-learning first: orders, library and earnings hold on to it.
        await tx.libraryItem.deleteMany({ where: { materialId: inn(M) } });
        const items = await tx.orderItem.findMany({ where: { materialId: inn(M) }, select: { id: true } });
        await tx.earning.deleteMany({ where: { orderItemId: inn(items.map((x) => x.id)) } });
        await tx.orderItem.deleteMany({ where: { materialId: inn(M) } });
        await tx.material.deleteMany({ where: { id: inn(M) } });
        await tx.material.updateMany({ where: { id: inn(sold) }, data: { status: 'REMOVED' } });

        await tx.providerProfile.updateMany({ where: { schoolId: inn(S) }, data: { schoolId: null } });
        await tx.providerProfile.updateMany({ where: { institutionId: inn(I) }, data: { institutionId: null } });
        await tx.changeRequest.deleteMany({ where: { entityId: inn(T) } });
        await tx.dailyStat.deleteMany({ where: { targetId: inn(T) } });
        await tx.school.deleteMany({ where: { id: inn(S) } });
        await tx.institution.deleteMany({ where: { id: inn(I) } });

        // Logins: their messages and unpaid orders, then the seller profiles with nothing left on them.
        await tx.enquiryMessage.deleteMany({ where: { authorId: inn(U) } });
        await tx.enquiry.deleteMany({ where: { senderId: inn(U) } });
        const orders = await tx.order.findMany({ where: { userId: inn(U) }, select: { id: true } });
        const O = orders.map((o) => o.id);
        await tx.payment.deleteMany({ where: { orderId: inn(O) } });
        await tx.order.deleteMany({ where: { id: inn(O) } });
        // The shared "SchoolsPortal UG" seller may hang on the demo super admin: hand it to a real one.
        const busy = await tx.providerProfile.findMany({
          where: {
            userId: inn(U),
            OR: [{ materials: { some: {} } }, { earnings: { some: {} } }, { payouts: { some: {} } }],
          },
          select: { id: true, userId: true },
        });
        const keep = [];
        for (const b of busy) {
          const next = await tx.user.findFirst({
            where: { role: 'SUPER_ADMIN', status: 'ACTIVE', id: { notIn: U }, providerProfile: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          });
          if (next) await tx.providerProfile.update({ where: { id: b.id }, data: { userId: next.id } });
          else keep.push(b.userId);
        }
        const shut = [...closed, ...keep];
        await tx.refreshToken.deleteMany({ where: { userId: inn(shut) } });
        await tx.user.updateMany({
          where: { id: inn(shut), role: { not: 'SUPER_ADMIN' } },
          data: { status: 'SUSPENDED' },
        });
        await tx.user.deleteMany({ where: { id: inn(U.filter((x) => !keep.includes(x))) } });

        const value = new Date().toISOString();
        await tx.setting.upsert({ where: { key: MARK }, update: { value }, create: { key: MARK, value } });
      },
      { timeout: 120_000, maxWait: 20_000 },
    );
    console.log('Demo data removed.');
    if (S.length || I.length || M.length)
      await removeFiles().then(
        (n) => console.log(`${n} demo pictures removed.`),
        (e) => console.warn(`WARNING: demo pictures were not removed: ${e.message}`),
      );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
