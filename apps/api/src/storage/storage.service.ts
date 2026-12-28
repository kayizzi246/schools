import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import type { Readable } from 'stream';
import { randomToken } from '../common/crypto';
import { env } from '../config/env';
import { publicUrl } from './storage.util';

export type Bucket = 'public' | 'private';

const client = (endpoint: string | undefined, pathStyle: boolean) =>
  new S3Client({
    region: env.S3_REGION,
    endpoint,
    forcePathStyle: pathStyle || env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
    // Newer SDKs add CRC32 checksums to presigned URLs by default; SeaweedFS/MinIO/R2 reject those browser uploads.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

/** S3-compatible storage (SeaweedFS/MinIO in dev and self-hosted, Cloudflare R2 in the cloud). */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  /** What the server itself reads, writes and checks: straight to storage when there is an address inside the network. */
  readonly s3 = client(env.S3_INTERNAL_ENDPOINT ?? env.S3_ENDPOINT, Boolean(env.S3_INTERNAL_ENDPOINT));
  /** Only for links given to browsers: those are signed for the public address. */
  private readonly signer = client(env.S3_ENDPOINT, false);

  bucket(b: Bucket) {
    return b === 'public' ? env.S3_BUCKET_PUBLIC : env.S3_BUCKET_PRIVATE;
  }

  /** Create buckets in development if missing (production buckets are created once by hand). */
  async onModuleInit() {
    if (env.NODE_ENV === 'production' || !env.S3_ENDPOINT) return;
    for (const b of ['public', 'private'] as const) {
      const Bucket = this.bucket(b);
      try {
        await this.s3.send(new HeadBucketCommand({ Bucket }));
      } catch {
        try {
          await this.s3.send(new CreateBucketCommand({ Bucket }));
          if (b === 'public') {
            const policy = {
              Version: '2012-10-17',
              Statement: [
                {
                  Effect: 'Allow',
                  Principal: '*',
                  Action: ['s3:GetObject'],
                  Resource: [`arn:aws:s3:::${Bucket}/*`],
                },
              ],
            };
            await this.s3
              .send(new PutBucketPolicyCommand({ Bucket, Policy: JSON.stringify(policy) }))
              .catch(() => undefined);
          }
          this.logger.log(`Created bucket ${Bucket}`);
        } catch (e) {
          this.logger.warn(`Storage not reachable (${(e as Error).message}); uploads will fail until it is.`);
          return;
        }
      }
    }
  }

  newKey(prefix: string, filename: string) {
    const ext = (filename.split('.').pop() ?? 'bin')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 5);
    return `${prefix}/${new Date().toISOString().slice(0, 7)}/${randomToken(12)}.${ext}`;
  }

  /**
   * Presigned PUT so the browser uploads directly to storage. The file type and size are part of the signature, so the
   * link takes exactly the file that was asked for: no web page instead of a photo, and nothing bigger.
   */
  presignPut(b: Bucket, key: string, contentType: string, size: number, maxAgeSec = 600) {
    return getSignedUrl(
      this.signer,
      new PutObjectCommand({
        Bucket: this.bucket(b),
        Key: key,
        ContentType: contentType,
        ContentLength: size,
      }),
      { expiresIn: maxAgeSec, signableHeaders: new Set(['host', 'content-type', 'content-length']) },
    );
  }

  /** Short-lived signed GET (paid files: 5 minutes). */
  presignGet(b: Bucket, key: string, maxAgeSec = 300, downloadName?: string) {
    return getSignedUrl(
      this.signer,
      new GetObjectCommand({
        Bucket: this.bucket(b),
        Key: key,
        ResponseContentDisposition: downloadName
          ? `attachment; filename="${downloadName.replace(/"/g, '')}"`
          : undefined,
      }),
      { expiresIn: maxAgeSec },
    );
  }

  /** Size and type of a file, or null when it is not there. Any other trouble is said, not taken for "not there". */
  async head(b: Bucket, key: string) {
    try {
      const h = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket(b), Key: key }));
      return { size: h.ContentLength ?? 0, contentType: h.ContentType ?? 'application/octet-stream' };
    } catch (e) {
      const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return null;
      this.logger.error(`Could not check ${key}: ${(e as Error).name} (${status ?? 'no answer'})`);
      throw new ServiceUnavailableException('We could not save this file just now. Please try again.');
    }
  }

  async put(b: Bucket, key: string, body: Buffer, contentType: string) {
    await this.s3.send(
      // Every file gets a new name (never overwritten), so browsers and Cloudflare may keep it for a year.
      new PutObjectCommand({
        Bucket: this.bucket(b),
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return key;
  }

  /** A file from disk, without loading it into memory. */
  async putFile(b: Bucket, key: string, body: Readable, size: number, contentType: string) {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket(b),
        Key: key,
        Body: body,
        ContentLength: size,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  async getBuffer(b: Bucket, key: string): Promise<Buffer> {
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket(b), Key: key }));
    const chunks: Buffer[] = [];
    for await (const c of res.Body as Readable) chunks.push(Buffer.from(c as Buffer));
    return Buffer.concat(chunks);
  }

  async getStream(b: Bucket, key: string, range?: string) {
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket(b), Key: key, Range: range }));
    return {
      body: res.Body as Readable,
      contentType: res.ContentType,
      contentLength: res.ContentLength,
      contentRange: res.ContentRange,
    };
  }

  async remove(b: Bucket, key: string) {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket(b), Key: key })).catch(() => undefined);
  }

  publicUrl = publicUrl;
}
