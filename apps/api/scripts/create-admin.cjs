// Create an admin login, or promote an existing account to admin.
//
//   node scripts/create-admin.cjs --phone 0772123456 --name "Jane Admin" [--role SUPER_ADMIN|MODERATOR] [--email a@b.ug]
//   --only-if-no-admin: do nothing when a SUPER_ADMIN already exists
//   --only-if-missing:  do nothing when this phone already has an account (used on every deploy by release.cjs)
//
// The password is read from ADMIN_PASSWORD, or asked for (hidden) when the variable is not set.
// An existing account with that phone keeps its data: it gets the new role, is marked active and phone-verified,
// gets the new password if one was given, and is signed out everywhere so the new role applies at next login.
// Needs DATABASE_URL. In the api container: docker exec -it <api-container> node scripts/create-admin.cjs ...
const readline = require('node:readline');
const { createPrismaClient } = require('@edu/db');
const { normalizeUgPhone, passwordSchema } = require('@edu/shared');
const { hash } = require('@node-rs/argon2');

const ROLES = ['SUPER_ADMIN', 'MODERATOR'];

function args() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const key = a[i].slice(2);
    const next = a[i + 1];
    out[key] = next && !next.startsWith('--') ? (i++, next) : 'true';
  }
  return out;
}

function fail(msg) {
  console.error(`\n  ${msg}\n`);
  console.error(
    '  Usage: node scripts/create-admin.cjs --phone 07XXXXXXXX --name "Full Name" [--role SUPER_ADMIN|MODERATOR] [--email you@example.ug]\n',
  );
  process.exit(1);
}

/** Ask for a value without echoing it (password). */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
    };
    rl.question(question, (v) => {
      rl.close();
      process.stdout.write('\n');
      resolve(v);
    });
  });
}

async function main() {
  const a = args();
  if (a.help) fail('Create an admin login.');
  const phone = normalizeUgPhone(a.phone ?? '');
  if (!phone) fail('Give a valid Ugandan phone number with --phone.');
  const role = (a.role ?? 'SUPER_ADMIN').toUpperCase();
  if (!ROLES.includes(role)) fail(`--role must be one of ${ROLES.join(', ')}.`);
  const email = a.email ? a.email.trim().toLowerCase() : undefined;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('That email address does not look right.');

  const prisma = createPrismaClient();
  try {
    // Used by scripts/release.cjs on every deploy: create the first admin once, never touch it afterwards.
    if (a['only-if-no-admin'] && (await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })) > 0) {
      console.log('  A super admin already exists: nothing to do.');
      return;
    }
    if (a['only-if-missing'] && (await prisma.user.findUnique({ where: { phone } }))) {
      console.log(`  ${phone} already has an account: nothing to do.`);
      return;
    }
    const existing = await prisma.user.findUnique({ where: { phone } });
    const name = (a.name ?? existing?.name ?? '').trim();
    if (name.length < 2) fail('Give the admin a name with --name.');

    let password = process.env.ADMIN_PASSWORD;
    if (!password && !existing) {
      if (!process.stdin.isTTY) fail('Set ADMIN_PASSWORD, or run with docker exec -it so the password can be typed.');
      password = await askHidden('Password for the new admin: ');
      const again = await askHidden('Type it again: ');
      if (password !== again) fail('The passwords do not match.');
    }
    if (password) {
      const ok = passwordSchema.safeParse(password);
      if (!ok.success) fail(`Password: ${ok.error.issues.map((i) => i.message).join(', ')}.`);
    }

    if (email) {
      const owner = await prisma.user.findUnique({ where: { email } });
      if (owner && owner.phone !== phone) fail('That email already belongs to another account.');
    }

    const passwordHash = password ? await hash(password) : undefined;
    if (existing) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: existing.id },
          data: {
            role,
            name,
            status: 'ACTIVE',
            isPhoneVerified: true,
            failedLoginCount: 0,
            lockedUntil: null,
            ...(email ? { email } : {}),
            ...(passwordHash ? { passwordHash } : {}),
          },
        }),
        prisma.refreshToken.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      console.log(`\n  ${existing.role} → ${role}: ${name} (${phone})${passwordHash ? ', password changed' : ''}.`);
    } else {
      await prisma.user.create({
        data: { phone, name, role, email, passwordHash, isPhoneVerified: true },
      });
      console.log(`\n  Created ${role}: ${name} (${phone}).`);
    }
    console.log('  Log in on the website with this phone number and password.\n');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
