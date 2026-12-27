import { adminDb, SUPABASE_URL } from '../lib/supabase';
import type { Bucket } from '../lib/types';

const MB = 1024 * 1024;
const image = ['image/jpeg', 'image/png', 'image/webp'];
export const rules: Record<Bucket, { types: string[]; max: number; words: string }> = {
  'profile-images': { types: image, max: 5 * MB, words: 'JPG, PNG or WebP picture' },
  'project-images': { types: image, max: 5 * MB, words: 'JPG, PNG or WebP picture' },
  'publication-pdfs': { types: ['application/pdf'], max: 20 * MB, words: 'PDF, up to 20 MB' },
  'achievement-certificates': { types: ['application/pdf', ...image], max: 10 * MB, words: 'PDF or picture, up to 10 MB' },
  'training-certificates': { types: ['application/pdf', ...image], max: 10 * MB, words: 'PDF or picture, up to 10 MB' },
  'cv-documents': { types: ['application/pdf'], max: 10 * MB, words: 'PDF, up to 10 MB' },
};

/** Look at the first bytes, because a file's name and stated type can be wrong. */
async function realType(file: Blob) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (s.startsWith('%PDF-')) return 'application/pdf';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'image/webp';
  return '';
}

/** Shrinks large photos and drops hidden data such as the GPS position. */
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This picture could not be read. Try saving it as a JPG.'); });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('This picture could not be prepared.'))), 'image/jpeg', 0.88));
}

export async function uploadFile(bucket: Bucket, file: File, onProgress: (percent: number) => void): Promise<{ path: string; size: number }> {
  const rule = rules[bucket];
  const type = await realType(file);
  if (!rule.types.includes(type)) throw new Error(`This file cannot be used here. Choose a ${rule.words}.`);
  const body = type.startsWith('image/') ? await prepareImage(file) : file;
  if (body.size > rule.max) throw new Error(`This file is too large (${(body.size / MB).toFixed(1)} MB). The limit is ${rule.max / MB} MB.`);
  const sent = type === 'application/pdf' ? type : 'image/jpeg';
  const stem = file.name.replace(/\.[^.]*$/, '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).toLowerCase() || 'file';
  const path = `${crypto.randomUUID()}/${stem}.${sent === 'application/pdf' ? 'pdf' : 'jpg'}`;
  const { data } = await adminDb().auth.getSession();
  if (!data.session) throw new Error('Your session has ended. Please sign in again.');

  // XMLHttpRequest, because fetch cannot report upload progress.
  await new Promise<void>((ok, fail) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${data.session!.access_token}`);
    xhr.setRequestHeader('Content-Type', sent);
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status < 300 ? ok() : fail(new Error(xhr.status === 413 ? 'This file is too large.' : 'The file was not accepted. Sign in again and retry.')));
    xhr.onerror = () => fail(new Error('The upload was interrupted. Check your connection and try again.'));
    xhr.send(body);
  });
  return { path, size: body.size };
}

/** Files that ship with the site ("./…") are not in storage. A failed clean-up is harmless. */
export async function deleteFile(bucket: Bucket, path: string) {
  if (!path.startsWith('./')) await adminDb().storage.from(bucket).remove([path]);
}
