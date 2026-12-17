// Does SMS work on this server? Shows the settings (never the password), sends one SMS and prints the answer.
//   node scripts/sms-test.cjs 07XXXXXXXX
// Dev: pnpm --filter @edu/api build, then pnpm --filter @edu/api sms-test 07XXXXXXXX
const { normalizeUgPhone } = require('@edu/shared');

async function main() {
  const wanted = !['false', '0'].includes(process.env.SMS_ENABLED ?? 'true');
  const { env } = require('../dist/config/env.js');
  const { createSmsProvider } = require('../dist/notifications/providers.js');
  console.log(`SMS_ENABLED       ${wanted}`);
  console.log(`SMS_PROVIDER      ${env.SMS_PROVIDER}`);
  console.log(`EGOSMS_USERNAME   ${env.EGOSMS_USERNAME || 'EMPTY'}`);
  console.log(`EGOSMS_PASSWORD   ${env.EGOSMS_PASSWORD ? 'filled in' : 'EMPTY'}`);
  console.log(`EGOSMS_SENDER_ID  ${env.EGOSMS_SENDER_ID || 'empty (default sender)'}`);
  console.log(`EGOSMS_URL        ${env.EGOSMS_URL}`);
  const fail = (why) => {
    console.error(`DOES NOT WORK: ${why}`);
    process.exit(1);
  };

  if (!wanted) fail('set SMS_ENABLED=true and redeploy.');
  if (env.SMS_PROVIDER !== 'egosms')
    fail('set SMS_PROVIDER=egosms and redeploy (now SMS only go to the log).');
  if (!env.EGOSMS_USERNAME || !env.EGOSMS_PASSWORD)
    fail('fill in EGOSMS_USERNAME and EGOSMS_PASSWORD, redeploy.');
  const phone = normalizeUgPhone(process.argv[2] ?? '');
  if (!phone) fail('give a phone number: node scripts/sms-test.cjs 07XXXXXXXX');

  const r = await createSmsProvider().send(phone, 'SchoolsPortal UG: this is a test SMS. It works.');
  if (!r.ok) fail(`EgoSMS says: ${r.error}`);
  console.log(
    `WORKS: EgoSMS took the SMS to ${phone}${r.costUGX === undefined ? '' : ` (${r.costUGX} UGX)`}.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
