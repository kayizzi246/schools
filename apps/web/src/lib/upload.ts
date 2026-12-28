'use client';

import type { UploadKind } from '@edu/shared';
import { api } from './api';

export interface Presigned {
  key: string;
  url: string;
  headers: Record<string, string>;
}

/**
 * Upload a file straight to storage: ask the API for a presigned URL, then PUT the bytes from the browser
 * (XHR so we can show progress). Returns the object key to confirm with the API afterwards.
 */
export async function uploadFile(
  presignPath: string,
  kind: UploadKind,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const p = await api<Presigned>(presignPath, {
    method: 'POST',
    json: { kind, contentType: file.type, size: file.size, filename: file.name },
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', p.url);
    Object.entries(p.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`));
    xhr.onerror = () =>
      reject(
        new Error(
          navigator.onLine === false
            ? 'You are offline. Connect, then try again.'
            : 'Upload failed. Try again.',
        ),
      );
    xhr.send(file);
  });
  return p.key;
}

export const MB = 1024 * 1024;
