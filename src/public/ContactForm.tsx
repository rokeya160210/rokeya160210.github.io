import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendContactMessage } from '../lib/api';

export function ContactForm({ preview = false }: { preview?: boolean }) {
  const opened = useRef(0);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  useEffect(() => { opened.current = performance.now(); }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) { setError('Messages cannot be sent from the preview.'); setState('error'); return; }
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setState('sending');
    try {
      await sendContactMessage({ name: f.name, email: f.email, subject: f.subject, message: f.message, website: f.website, elapsedMs: performance.now() - opened.current });
      form.reset();
      setState('sent');
    } catch (err) {
      setError(err instanceof Error && err.name === 'Error' ? err.message : 'The message could not be sent. Please check your connection and try again.');
      setState('error');
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-line bg-white p-5 sm:p-6" aria-label="Contact form">
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className="field-label">Your name</span><input className="input" name="name" required maxLength={120} autoComplete="name" /></label>
        <label><span className="field-label">Your email</span><input className="input" name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <label className="sm:col-span-2"><span className="field-label">Subject (optional)</span><input className="input" name="subject" maxLength={200} /></label>
        <label className="sm:col-span-2"><span className="field-label">Message</span><textarea className="input min-h-36" name="message" required minLength={10} maxLength={5000} /></label>
      </div>
      {/* Hidden from people. Automated senders tend to fill it in. */}
      <div className="hidden" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <button className="btn btn-primary mt-4 w-full sm:w-auto" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
      <p role="status" className={`mt-3 text-sm ${state === 'error' ? 'text-red-700' : 'text-emerald-800'}`}>
        {state === 'sent' ? 'Thank you. Your message has been sent.' : state === 'error' ? error : ''}
      </p>
    </form>
  );
}
