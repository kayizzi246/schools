/**
 * Headers for the web server's own API calls. The API counts rate limits per visitor: the shared secret tells it
 * the call comes from us, and x-client-ip says which visitor it is for: the last address in x-forwarded-for, the one
 * our own proxy wrote (a visitor can type the ones before it). The API checks if that is Cloudflare, and only then
 * believes cf-connecting-ip. Without these headers every visitor would share the web server's single bucket.
 */
const KEY = process.env.REVALIDATE_SECRET ?? '';

export function internalHeaders(incoming?: Headers | null): Record<string, string> {
  if (!KEY) return {};
  const ip = incoming?.get('x-forwarded-for')?.split(',').pop()?.trim();
  const cf = incoming?.get('cf-connecting-ip');
  return {
    'x-internal-key': KEY,
    ...(ip ? { 'x-client-ip': ip } : {}),
    ...(cf ? { 'x-client-cf': cf } : {}),
  };
}
