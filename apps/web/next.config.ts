import path from 'path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Standalone output is for the Linux Docker image; Windows blocks the symlinks it creates.
  output: process.platform === 'win32' ? undefined : 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@edu/shared'],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: '**' },
    ],
  },
};
export default config;
