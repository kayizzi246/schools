import { Injectable, Logger } from '@nestjs/common';
import net from 'node:net';
import { env } from '../config/env';
import { StorageService, type Bucket } from './storage.service';

/**
 * Virus scan hook for uploads. With CLAMAV_HOST set, files up to CLAMAV_MAX_MB are streamed to clamd (INSTREAM);
 * infected files are rejected and deleted. Without it, scanning is skipped (development).
 * If clamd is configured but unreachable, the upload is rejected (fail closed) unless CLAMAV_FAIL_OPEN=true.
 */
@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);
  constructor(private readonly storage: StorageService) {}

  get enabled() {
    return Boolean(env.CLAMAV_HOST);
  }

  /** true = clean (or not scanned), false = infected / could not be checked. */
  async isClean(bucket: Bucket, key: string, size: number): Promise<boolean> {
    if (!this.enabled) return true;
    if (size > env.CLAMAV_MAX_MB * 1024 * 1024) {
      this.logger.warn(`Not scanned (too large for clamd): ${key}`);
      return true;
    }
    try {
      const verdict = await this.scanBuffer(await this.storage.getBuffer(bucket, key));
      if (verdict !== 'OK') this.logger.warn(`Upload rejected by virus scan: ${key} → ${verdict}`);
      return verdict === 'OK';
    } catch (e) {
      this.logger.error(`Virus scan failed for ${key}: ${(e as Error).message}`);
      return env.CLAMAV_FAIL_OPEN;
    }
  }

  /** clamd INSTREAM: chunks prefixed with a 4-byte big-endian length, then a zero-length chunk. */
  scanBuffer(buf: Buffer): Promise<string> {
    return new Promise((resolve, reject) => {
      const sock = net.connect({ host: env.CLAMAV_HOST!, port: env.CLAMAV_PORT });
      let reply = '';
      sock.setTimeout(60_000, () => sock.destroy(new Error('clamd timeout')));
      sock.on('error', reject);
      sock.on('data', (d) => (reply += d.toString()));
      sock.on('end', () => {
        const r = reply.replace(/\0/g, '').trim(); // "stream: OK" | "stream: Eicar-Signature FOUND"
        resolve(/:\s*OK$/.test(r) ? 'OK' : r || 'NO_REPLY');
      });
      sock.on('connect', () => {
        sock.write('zINSTREAM\0');
        for (let i = 0; i < buf.length; i += 64 * 1024) {
          const chunk = buf.subarray(i, i + 64 * 1024);
          const len = Buffer.alloc(4);
          len.writeUInt32BE(chunk.length);
          sock.write(len);
          sock.write(chunk);
        }
        sock.write(Buffer.alloc(4));
      });
    });
  }
}
