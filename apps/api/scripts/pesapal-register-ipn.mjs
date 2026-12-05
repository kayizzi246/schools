#!/usr/bin/env node
/**
 * Register our IPN URL with Pesapal once per environment and print the ipn_id to put in PESAPAL_IPN_ID.
 *
 *   PESAPAL_ENV=sandbox PESAPAL_CONSUMER_KEY=… PESAPAL_CONSUMER_SECRET=… \
 *   API_PUBLIC_URL=https://api.example.ug node scripts/pesapal-register-ipn.mjs
 *
 * Add --list to show the IPN URLs already registered for these keys.
 */
const env = process.env;
const base =
  env.PESAPAL_ENV === 'live' ? 'https://pay.pesapal.com/v3/api' : 'https://cybqa.pesapal.com/pesapalv3/api';
const need = ['PESAPAL_CONSUMER_KEY', 'PESAPAL_CONSUMER_SECRET', 'API_PUBLIC_URL'].filter((k) => !env[k]);
if (need.length) {
  console.error(`Missing: ${need.join(', ')}`);
  process.exit(1);
}
if (!/^https:\/\//.test(env.API_PUBLIC_URL) && env.PESAPAL_ENV === 'live') {
  console.error('API_PUBLIC_URL must be https in live mode');
  process.exit(1);
}

async function call(path, body, token) {
  const res = await fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error?.message)
    throw new Error(`${path}: ${res.status} ${JSON.stringify(json.error ?? json)}`);
  return json;
}

const { token } = await call('/Auth/RequestToken', {
  consumer_key: env.PESAPAL_CONSUMER_KEY,
  consumer_secret: env.PESAPAL_CONSUMER_SECRET,
});
if (process.argv.includes('--list')) {
  console.table(await call('/URLSetup/GetIpnList', undefined, token));
} else {
  const url = `${env.API_PUBLIC_URL.replace(/\/$/, '')}/payments/ipn`;
  const r = await call('/URLSetup/RegisterIPN', { url, ipn_notification_type: 'GET' }, token);
  console.log(`Registered ${url} (${env.PESAPAL_ENV ?? 'sandbox'})`);
  console.log(`PESAPAL_IPN_ID=${r.ipn_id}`);
}
