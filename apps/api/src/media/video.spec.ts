import { compressArgs } from './video';

describe('compressArgs', () => {
  const args = compressArgs('in.mov', 'out.mp4');
  const after = (flag: string) => args[args.indexOf(flag) + 1];

  it('reads plain video files from disk only', () => {
    expect(after('-protocol_whitelist')).toBe('file');
    expect(after('-format_whitelist')).not.toMatch(/hls|concat/);
    expect(args.indexOf('-format_whitelist')).toBeLessThan(args.indexOf('-i'));
  });
  it('makes a small MP4 that plays everywhere and drops the metadata (GPS)', () => {
    expect(after('-c:v')).toBe('libx264');
    expect(after('-pix_fmt')).toBe('yuv420p');
    expect(after('-movflags')).toBe('+faststart');
    expect(after('-map_metadata')).toBe('-1');
    expect(args.at(-1)).toBe('out.mp4');
  });
});
