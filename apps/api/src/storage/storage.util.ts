import { env } from '../config/env';

/** Public URL for an object in the public bucket (photos, covers, previews). */
export function publicUrl(key: string) {
  if (/^https?:\/\//.test(key)) return key;
  const base = env.S3_PUBLIC_URL.replace(/\/$/, '');
  // R2/custom domains serve the bucket at the root; path-style (MinIO/SeaweedFS) needs the bucket name.
  return env.S3_FORCE_PATH_STYLE ? `${base}/${env.S3_BUCKET_PUBLIC}/${key}` : `${base}/${key}`;
}
