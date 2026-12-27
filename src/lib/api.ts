import type { SiteContent } from './types';
import { visitorDb } from './supabase';

export async function fetchSiteContent(): Promise<SiteContent> {
  const { data, error } = await visitorDb().rpc('get_site_content', {}, { get: true }).abortSignal(AbortSignal.timeout(20_000));
  if (error) throw new Error('The server could not be reached. Please try again.');
  return data as SiteContent;
}

export async function sendContactMessage(m: { name: string; email: string; subject: string; message: string; website: string; elapsedMs: number }) {
  const { error } = await visitorDb().rpc('submit_contact_message', {
    p_name: m.name, p_email: m.email, p_subject: m.subject, p_message: m.message, p_website: m.website, p_elapsed_ms: Math.round(m.elapsedMs),
  });
  // P0001 is a message written for people in the database function.
  if (error) throw new Error(error.code === 'P0001' ? error.message : 'The message could not be sent. Please check your connection and try again.');
}
