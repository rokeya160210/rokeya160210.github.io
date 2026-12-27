import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { adminDb } from '../lib/supabase';
import type { Bucket, ContactMessage, ListTable, SiteContent, Singleton } from '../lib/types';
import { entities, singletons, type Field } from './entities';
import { deleteFile } from './upload';

export type Values = Record<string, unknown>;
export type Table = ListTable | Singleton;
export interface Draft { entity: Table; row_id: string; data: Values; updated_at: string }

/** Database messages in words that help the person using the dashboard. */
export function explain(error: { message?: string; code?: string } | null): string {
  const m = error?.message ?? '';
  if (error?.code === '42501' || /row-level security/i.test(m)) return 'This account is not allowed to make changes. Sign out and sign in again.';
  if (error?.code === '23514') return 'One of the fields has a value that is not allowed. Check links, dates and long texts.';
  if (/fetch|network|load failed/i.test(m)) return 'No connection to the server. Check your internet and try again. If this continues, the Supabase project may be paused.';
  if (/jwt|token/i.test(m)) return 'Your session has ended. Please sign in again.';
  return m || 'Something went wrong. Please try again.';
}
const must = <T,>({ data, error }: { data: T; error: { message: string; code?: string } | null }) => { if (error) throw new Error(explain(error)); return data; };

export const fieldsOf = (table: Table): Field[] => {
  const all = [...entities.filter((e) => e.table === table), ...singletons.filter((s) => s.table === table)].flatMap((x) => x.fields);
  return all;
};

function useStore() {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const db = adminDb();
      const [c, d, m] = await Promise.all([
        db.rpc('get_site_content'), db.from('content_drafts').select('*'),
        db.from('contact_messages').select('id,name,email,subject,message,is_read,created_at').order('created_at', { ascending: false }).limit(500),
      ]);
      setContent(must(c) as SiteContent); setDrafts(must(d) as Draft[]); setMessages(must(m) as ContactMessage[]); setError('');
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  return useMemo(() => {
    const db = adminDb();
    const draftOf = (table: Table, id: string) => drafts.find((d) => d.entity === table && d.row_id === id);
    const rowOf = (table: Table, id: string) => {
      const v = content?.[table];
      return (Array.isArray(v) ? (v as { id: string }[]).find((r) => r.id === id) : v) as unknown as (Values & { id: string }) | undefined;
    };
    const filesOf = (table: Table, values: Values | undefined) =>
      fieldsOf(table).filter((f) => f.bucket && values?.[f.name]).map((f) => ({ field: f.name, bucket: f.bucket as Bucket, path: values![f.name] as string }));
    /** Remove files that neither the live record nor its draft uses any more. */
    const removeUnused = (table: Table, before: (Values | undefined)[], after: (Values | undefined)[]) => {
      const kept = new Set(after.flatMap((v) => filesOf(table, v)).map((f) => f.path));
      return Promise.all(before.flatMap((v) => filesOf(table, v)).filter((f) => !kept.has(f.path)).map((f) => deleteFile(f.bucket, f.path)));
    };
    const writeRow = async (table: Table, id: string | null, values: Values) => {
      const { publication_ids, ...row } = values;
      const saved = must(id ? await db.from(table).update(row).eq('id', id).select('id') : await db.from(table).insert(row).select('id')) as { id: string }[];
      if (!saved.length) throw new Error('Nothing was saved. The record may have been deleted, or this account is not allowed to change it.');
      if (publication_ids) must(await db.rpc('set_project_publications', { p_project: saved[0].id, p_ids: publication_ids }));
      return saved[0].id;
    };
    const putDraft = async (table: Table, id: string, data: Values) =>
      must(Object.keys(data).length ? await db.from('content_drafts').upsert({ entity: table, row_id: id, data }) : await db.from('content_drafts').delete().eq('entity', table).eq('row_id', id));

    const publish = async (table: Table, id: string | null, values: Values, create: Values = {}) => {
      const before = id ? rowOf(table, id) : undefined;
      const draft = id ? draftOf(table, id)?.data : undefined;
      const savedId = await writeRow(table, id, { ...(id ? {} : create), ...values, is_published: true });
      if (draft) {
        const rest = Object.fromEntries(Object.entries(draft).filter(([k]) => !(k in values)));
        await putDraft(table, savedId, rest);
        await removeUnused(table, [before, draft], [{ ...before, ...values }, rest]);
      } else await removeUnused(table, [before], [{ ...before, ...values }]);
      return savedId;
    };

    return {
      content: content as SiteContent, ready: content !== null, drafts, messages, error, reload, draftOf, rowOf,
      publish: async (...a: Parameters<typeof publish>) => { const id = await publish(...a); await reload(); return id; },
      /** Published records keep their live version; the edit waits in content_drafts. */
      async saveDraft(table: Table, id: string | null, values: Values, create: Values = {}) {
        const row = id ? rowOf(table, id) : undefined;
        let savedId = id;
        if (row?.is_published) await putDraft(table, id!, { ...draftOf(table, id!)?.data, ...values });
        else { savedId = await writeRow(table, id, { ...(id ? {} : create), ...values, is_published: false }); await removeUnused(table, [row], [{ ...row, ...values }]); }
        await reload();
        return savedId!;
      },
      async discardDraft(table: Table, id: string) {
        const draft = draftOf(table, id)?.data;
        await putDraft(table, id, {});
        await removeUnused(table, [draft], [rowOf(table, id)]);
        await reload();
      },
      async publishAllDrafts() {
        try { for (const d of drafts) if (rowOf(d.entity, d.row_id)) await publish(d.entity, d.row_id, d.data); } finally { await reload(); }
      },
      async setVisible(table: ListTable, id: string, visible: boolean) {
        const rows = must(await db.from(table).update({ is_published: visible }).eq('id', id).select('id')) as unknown[];
        if (!rows.length) throw new Error('Nothing was changed. Please sign in again.');
        await reload();
      },
      async remove(table: ListTable, id: string) {
        const gone = [rowOf(table, id), draftOf(table, id)?.data];
        const rows = must(await db.from(table).delete().eq('id', id).select('id')) as unknown[];
        if (!rows.length) throw new Error('Nothing was deleted. Please sign in again.');
        await removeUnused(table, gone, []);
        await reload();
      },
      async reorder(table: ListTable, ids: string[]) {
        must(await db.rpc('reorder_items', { p_table: table, p_ids: ids }));
        await reload();
      },
    };
  }, [content, drafts, messages, error, reload]);
}

const Ctx = createContext<ReturnType<typeof useStore> | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useStore()}>{children}</Ctx.Provider>;
export const useAdmin = () => useContext(Ctx)!;
