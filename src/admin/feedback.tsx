import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../public/ui';

interface Question { title: string; text: string; action: string; danger?: boolean }
interface Feedback { toast: (text: string, kind?: 'ok' | 'error') => void; confirm: (q: Question) => Promise<boolean>; setDirty: (v: boolean) => void }
const Ctx = createContext<Feedback>(null!);
export const useFeedback = () => useContext(Ctx);
export const leaveQuestion: Question = { title: 'Leave without saving?', text: 'Your changes on this page will be lost.', action: 'Leave page', danger: true };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: 'ok' | 'error' }[]>([]);
  const [question, setQuestion] = useState<(Question & { answer: (v: boolean) => void }) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false);

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'ok' ? 4000 : 9000);
  }, []);
  const confirm = useCallback((q: Question) => new Promise<boolean>((answer) => setQuestion({ ...q, answer })), []);
  const setDirty = useCallback((v: boolean) => { dirty.current = v; }, []);
  const close = (v: boolean) => { question?.answer(v); setQuestion(null); };

  useEffect(() => { if (question) dialog.current?.showModal(); }, [question]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href^="#/"]');
      if (!a || !dirty.current || a.getAttribute('target')) return;
      e.preventDefault(); e.stopPropagation();
      void confirm(leaveQuestion).then((yes) => { if (yes) { dirty.current = false; location.hash = a.getAttribute('href')!; } });
    };
    addEventListener('beforeunload', warn);
    document.addEventListener('click', click, true);
    return () => { removeEventListener('beforeunload', warn); document.removeEventListener('click', click, true); };
  }, [confirm]);

  return (
    <Ctx.Provider value={{ toast, confirm, setDirty }}>
      {children}
      {question && (
        <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); close(false); }} aria-labelledby="dialog-title" className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-white p-6 shadow-xl backdrop:bg-navy-950/50">
          <h2 id="dialog-title" className="text-lg font-semibold">{question.title}</h2>
          <p className="mt-2">{question.text}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" className="btn btn-secondary" onClick={() => close(false)}>Cancel</button>
            <button type="button" className={`btn ${question.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{question.action}</button>
          </div>
        </dialog>
      )}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 sm:bottom-6" aria-live="polite">
        {toasts.map((t) => (
          <p key={t.id} role={t.kind === 'error' ? 'alert' : undefined} className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-md px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === 'ok' ? 'bg-navy-900' : 'bg-red-800'}`}>
            <Icon name={t.kind === 'ok' ? 'check' : 'close'} className="mt-0.5 size-4" />{t.text}
          </p>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useTitle = (title: string) => useEffect(() => { document.title = `${title} | Dashboard`; }, [title]);
