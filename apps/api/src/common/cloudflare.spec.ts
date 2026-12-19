import { visitorIp } from './cloudflare';

describe('visitorIp', () => {
  it('believes cf-connecting-ip only from Cloudflare', () => {
    expect(visitorIp('172.68.1.2', '41.210.1.1')).toBe('41.210.1.1');
    expect(visitorIp('::ffff:104.16.0.9', '41.210.1.1')).toBe('41.210.1.1');
    expect(visitorIp('2606:4700::1', '2c0f:eb68::1')).toBe('2c0f:eb68::1');
    expect(visitorIp('41.210.9.9', '1.2.3.4')).toBe('41.210.9.9'); // made up by the visitor
    expect(visitorIp('172.68.1.2', 'not an address')).toBe('172.68.1.2');
    expect(visitorIp(undefined, '1.2.3.4')).toBeUndefined();
  });
});
