import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:3001'),
  /** Internal URL of the web app for on-demand ISR revalidation (POST /api/revalidate). Empty = skip. */
  WEB_INTERNAL_URL: z.string().default(''),
  REVALIDATE_SECRET: z.string().default(''),
  API_PUBLIC_URL: z.string().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  COOKIE_DOMAIN: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  COOKIE_SECURE: bool,
  S3_ENDPOINT: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  /**
   * Storage as our own server reaches it (http://storage:8333 in the Coolify stack). S3_ENDPOINT is the public address
   * for browser uploads; going there from the server passes through Cloudflare, which breaks signed requests.
   */
  S3_INTERNAL_ENDPOINT: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  S3_PUBLIC_URL: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY: z.string().default(''),
  S3_SECRET_KEY: z.string().default(''),
  S3_BUCKET_PRIVATE: z.string().default('edu-private'),
  S3_BUCKET_PUBLIC: z.string().default('edu-public'),
  S3_FORCE_PATH_STYLE: bool,
  /**
   * false = no SMS at all (testing without an SMS account, owner 2026-12-11): sign-up needs no code, login is by
   * password only, the pass pop-up asks phone + password, and no notice goes by SMS.
   */
  SMS_ENABLED: z
    .enum(['true', 'false', '1', '0'])
    .default('true')
    .transform((v) => v === 'true' || v === '1'),
  /**
   * false = the parent pass is switched off (owner 2026-12-11, while the designs are being worked on): every
   * profile and Compare open for everyone and the web never shows the pass pop-up.
   */
  ACCESS_PASS_REQUIRED: z
    .enum(['true', 'false', '1', '0'])
    .default('true')
    .transform((v) => v === 'true' || v === '1'),
  SMS_PROVIDER: z.enum(['console', 'egosms']).default('console'),
  EGOSMS_USERNAME: z.string().trim().default(''),
  EGOSMS_PASSWORD: z.string().trim().default(''),
  EGOSMS_SENDER_ID: z.string().trim().default(''),
  EGOSMS_URL: z.string().default('https://www.egosms.co/api/v1/json/'),
  /** Most SMS codes the whole site sends in 24 hours (protects the EgoSMS balance from scripts). */
  /** Place names in search (e.g. "Mengo"): osm | off. With a Google key the Location box asks Google Maps first. */
  GEOCODER: z.enum(['osm', 'off']).default('osm'),
  GOOGLE_MAPS_API_KEY: z.string().trim().default(''),
  NOMINATIM_URL: z.string().url().default('https://nominatim.openstreetmap.org/'),
  SMS_DAILY_CAP: z.coerce.number().int().positive().default(1500),
  /** WhatsApp alerts to school / institution teams: console (dev, prints to the log) or Meta WhatsApp Cloud API. */
  WHATSAPP_PROVIDER: z.enum(['console', 'cloud']).default('console'),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_API_VERSION: z.string().default('v21.0'),
  /** Language code the message templates were approved in (WhatsApp Manager). */
  WHATSAPP_LANG: z.string().default('en'),
  NEW_DEVICE_OTP: bool,
  /** Google sign-in (OAuth client of type "Web application"). Leave empty to hide the Google button. */
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  /**
   * Make all listing photos and logos clearer with a free AI model on our own server (apps/api/ai). Runs in the
   * background worker, so only with QUEUE_MODE=redis. false = off; pictures still get the light sharpening.
   */
  IMAGE_AI: z
    .string()
    .default('true')
    .transform((v) => v !== 'false' && v !== '0'),
  /** Compress uploaded school videos (both are in the Docker image; on a dev machine: install ffmpeg or set the paths). */
  FFMPEG_PATH: z.string().default('ffmpeg'),
  FFPROBE_PATH: z.string().default('ffprobe'),
  QUEUE_MODE: z.enum(['redis', 'inline']).default('redis'),
  RUN_WORKER: bool,
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_SECURE: bool,
  EMAIL_FROM: z.string().default('SchoolsPortal UG <no-reply@example.ug>'),
  PESAPAL_ENV: z.enum(['mock', 'sandbox', 'live']).default('mock'),
  PESAPAL_CONSUMER_KEY: z.string().optional(),
  PESAPAL_CONSUMER_SECRET: z.string().optional(),
  PESAPAL_IPN_ID: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  CLAMAV_HOST: z.string().optional(),
  CLAMAV_PORT: z.coerce.number().default(3310),
  CLAMAV_MAX_MB: z.coerce.number().default(100),
  CLAMAV_FAIL_OPEN: bool,
  SEARCH_CACHE_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
  /** Multiplies every rate limit. 1 in production; raise it locally so repeated e2e runs from one IP are not blocked. */
  THROTTLE_MULTIPLIER: z.coerce.number().int().min(1).max(10_000).default(1),
  LOG_LEVEL: z.string().default('info'),
});

export type Env = z.infer<typeof schema>;

/**
 * EgoSMS without a username or password cannot send anything. With SMS "on", people would then wait for a code that
 * never comes and nobody could log in, so SMS counts as off (passwords) until both are filled in.
 */
export function smsCanWork(
  e: Pick<Env, 'SMS_ENABLED' | 'SMS_PROVIDER' | 'EGOSMS_USERNAME' | 'EGOSMS_PASSWORD'>,
) {
  return e.SMS_ENABLED && (e.SMS_PROVIDER !== 'egosms' || Boolean(e.EGOSMS_USERNAME && e.EGOSMS_PASSWORD));
}

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_ACCESS_SECRET.startsWith('dev-')) {
    throw new Error('Set real JWT secrets in production');
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.THROTTLE_MULTIPLIER !== 1) {
    throw new Error('THROTTLE_MULTIPLIER must be 1 in production');
  }
  if (parsed.data.SMS_ENABLED && !smsCanWork(parsed.data)) {
    console.warn('SMS is OFF: EGOSMS_USERNAME or EGOSMS_PASSWORD is empty. Sign-up and login use passwords.');
    parsed.data.SMS_ENABLED = false;
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.PESAPAL_ENV !== 'live') {
    console.warn(
      `PAYMENTS ARE TEST ONLY (PESAPAL_ENV=${parsed.data.PESAPAL_ENV}): passes and materials can be had without ` +
        'paying. Set PESAPAL_ENV=live with the live keys before taking real payments.',
    );
  }
  return parsed.data;
}

export const env: Env = load();

/** Rate-limit multiplier: generous in unit/e2e tests, THROTTLE_MULTIPLIER otherwise (1 in production). */
export function throttleFactor(testFactor: number) {
  return env.NODE_ENV === 'test' ? testFactor : env.THROTTLE_MULTIPLIER;
}
