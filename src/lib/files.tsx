import { createContext, useContext, useState, type MouseEvent, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, visitorDb } from './supabase';
import type { Bucket } from './types';

const bundled = (path: string) => path.startsWith('./');

/** Photos live in public buckets. "./name" is a file shipped with the site. */
export const imageUrl = (bucket: Bucket, path: string) => (bundled(path) ? path : `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`);

/** PDFs and certificates are private: ask for a link that works for ten minutes. */
export async function signedUrl(db: SupabaseClient, bucket: Bucket, path: string, downloadAs?: string) {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(path, 600, downloadAs ? { download: downloadAs } : undefined);
  if (error) throw new Error('This file is not available.');
  return data.signedUrl;
}

/** The dashboard provides its signed-in client here, so previews can open unpublished files. */
export const FileDb = createContext<SupabaseClient | null>(null);

export function FileLink({ bucket, path, downloadAs, className, children }: { bucket: Bucket; path: string; downloadAs?: string; className: string; children: ReactNode }) {
  const db = useContext(FileDb);
  const [failed, setFailed] = useState(false);
  async function open(e: MouseEvent) {
    e.preventDefault();
    setFailed(false);
    // The tab must open during the click itself, or phones block it as a pop-up.
    const tab = downloadAs ? null : window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const url = await signedUrl(db ?? visitorDb(), bucket, path, downloadAs);
      if (tab) tab.location.replace(url); else window.location.assign(url);
    } catch { tab?.close(); setFailed(true); }
  }
  return (
    <>
      <button type="button" className={className} onClick={open}>{children}</button>
      {failed && <span role="alert" className="self-center text-sm text-red-700">This file is not available right now.</span>}
    </>
  );
}
