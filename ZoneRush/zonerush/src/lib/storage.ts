import { createClient } from './supabase/server';
import { sniffImage, MAX_UPLOAD_BYTES } from './validation';

export type UploadBucket = 'avatars' | 'tournament-qr' | 'guild-emblem';

export type UploadResult =
  | { ok: true; path: string }
  | { ok: false; code: 'UPLOAD_TOO_LARGE' | 'UPLOAD_BAD_TYPE' | 'UPLOAD_FAILED' };

/**
 * Validates and stores a user image in a PRIVATE bucket.
 * - hard 5 MB ceiling
 * - extension + declared mime + magic-byte sniff must all agree
 * - object path is namespaced by owner so storage RLS can scope access
 */
export async function uploadImage(
  file: File | null,
  bucket: UploadBucket,
  ownerId: string
): Promise<UploadResult> {
  if (!file || file.size === 0) return { ok: false, code: 'UPLOAD_FAILED' };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, code: 'UPLOAD_TOO_LARGE' };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffImage(bytes);
  if (!sniffed) return { ok: false, code: 'UPLOAD_BAD_TYPE' };

  const ext = sniffed === 'image/png' ? 'png' : sniffed === 'image/webp' ? 'webp' : 'jpg';
  const path = `${ownerId}/${crypto.randomUUID()}.${ext}`;

  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType: sniffed,
    upsert: false,
    cacheControl: '3600',
  });

  if (error) {
    console.error('[uploadImage]', error.message);
    return { ok: false, code: 'UPLOAD_FAILED' };
  }
  return { ok: true, path };
}

/** Short-lived signed URL for a private object. */
export async function signedUrl(
  bucket: UploadBucket,
  path: string | null | undefined,
  expiresIn = 3600
): Promise<string | null> {
  if (!path) return null;
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data) return null;
  return data.signedUrl;
}
