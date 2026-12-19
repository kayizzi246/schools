import { BlockList, isIP } from 'node:net';

/** Cloudflare's own addresses (cloudflare.com/ips). They change about once in several years. */
const RANGES = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];
const list = new BlockList();
for (const r of RANGES) {
  const [net, bits] = r.split('/') as [string, string];
  list.addSubnet(net, Number(bits), net.includes(':') ? 'ipv6' : 'ipv4');
}

/**
 * The visitor's address. `cf-connecting-ip` counts only when the connection really comes from Cloudflare: anyone
 * else can type that header, and a new made-up address on every request would switch the rate limits off.
 */
export function visitorIp(peer: string | undefined, cfHeader: string | undefined): string | undefined {
  const ip = peer?.trim().replace(/^::ffff:/i, '');
  const kind = isIP(ip ?? '');
  if (ip && kind && cfHeader && isIP(cfHeader) && list.check(ip, kind === 6 ? 'ipv6' : 'ipv4'))
    return cfHeader;
  return ip || undefined;
}
