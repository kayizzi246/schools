/**
 * Headers for the web server's own API calls. The API counts rate limits per visitor: the shared secret tells it
 * the call comes from us, and x-client-ip says which visitor it is for (Cloudflare's cf-connecting-ip).
 * Without them every visitor would share the web server's single bucket.
 */
const KEY = process.env.REVALIDATE_SECRET ?? '';

export function internalHeaders(incoming?: Headers | null): Record<string, string> {
  if (!KEY) return {};
  const ip =
    incoming?.get('cf-connecting-ip') ?? incoming?.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined;
  return { 'x-internal-key': KEY, ...(ip ? { 'x-client-ip': ip } : {}) };
}
