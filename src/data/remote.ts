import type { SupabaseClient } from '@supabase/supabase-js';
import type { OposDb } from './db';
import {
  missingQuestions,
  missingReviews,
  toRemoteReview,
  type RemoteQuestion,
  type RemoteReview,
} from './syncLogic';
import {
  NOTES_INDEX,
  QUESTION_NOTES,
  parseNotesIndex,
  parseQuestionNotes,
  type QuestionNote,
} from '../domain/notes';
import { browserStorage } from './browserStorage';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** The shared backend is optional: without configuration everything stays in this browser. */
export const remoteConfigured = Boolean(URL && KEY);

let clientPromise: Promise<SupabaseClient> | null = null;

/** Loads the Supabase client lazily so it does not weigh on the bundle when unused. */
function client(): Promise<SupabaseClient> | null {
  if (!remoteConfigured) return null;
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(URL!, KEY!, {
      // PKCE returns "?code=" in the query string, which does not clash with the hash router.
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    }),
  );
  return clientPromise;
}

export async function currentUserEmail(): Promise<string | null> {
  const c = await client();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data.session?.user.email ?? null;
}

/** Sends a magic link. Only users invited from the Supabase dashboard can sign in. */
export async function signIn(email: string): Promise<string | null> {
  const c = await client();
  if (!c) return 'La sincronización no está configurada.';
  const { error } = await c.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
      shouldCreateUser: false,
    },
  });
  return error ? error.message : null;
}

export async function signOut(): Promise<void> {
  const c = await client();
  await c?.auth.signOut();
  notesCache = null;
  questionNotesCache = null;
}

/**
 * Whether this browser keeps a Supabase session, read from the key supabase-js stores it under
 * (sb-<project>-auth-token), without loading supabase-js. Used to skip optional downloads.
 */
export function hasStoredSession(): boolean {
  if (!remoteConfigured) return false;
  try {
    const project = new globalThis.URL(URL!).hostname.split('.')[0];
    return browserStorage.hasForeign(`sb-${project}-auth-token`);
  } catch {
    return false;
  }
}

export interface SyncReport {
  pushedReviews: number;
  pulledReviews: number;
  pushedQuestions: number;
  pulledQuestions: number;
  invalidQuestions: string[];
}

/**
 * Two-way sync of shared content: question reviews and imported questions.
 * Personal progress never leaves the browser.
 */
export async function syncNow(db: OposDb, repositoryIds: ReadonlySet<string>): Promise<SyncReport> {
  const c = await client();
  if (!c) throw new Error('La sincronización no está configurada.');
  const { data: session } = await c.auth.getSession();
  if (!session.session) throw new Error('Inicia sesión para sincronizar.');

  // Push local reviews not sent yet.
  const pending = await db.reviews.filter((r) => !r.synced).toArray();
  if (pending.length) {
    const { error } = await c.from('question_reviews').upsert(pending.map(toRemoteReview), {
      onConflict: 'question_id,reviewed_at,reviewer',
      ignoreDuplicates: true,
    });
    if (error) throw new Error(`Error al enviar revisiones: ${error.message}`);
    await db.reviews.bulkUpdate(pending.map((r) => ({ key: r.id!, changes: { synced: true } })));
  }

  // Push imported questions not sent yet.
  const localQs = await db.localQuestions.filter((q) => !q.synced).toArray();
  if (localQs.length) {
    const rows: RemoteQuestion[] = localQs.map((q) => ({
      id: q.id,
      module_id: q.moduleId,
      data: q.question,
    }));
    const { error } = await c
      .from('imported_questions')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw new Error(`Error al enviar preguntas: ${error.message}`);
    await db.localQuestions.bulkUpdate(
      localQs.map((q) => ({ key: q.id, changes: { synced: true } })),
    );
  }

  // Pull.
  const reviewsRes = await c
    .from('question_reviews')
    .select('question_id,status,reviewer,note,reviewed_at');
  if (reviewsRes.error)
    throw new Error(`Error al descargar revisiones: ${reviewsRes.error.message}`);
  const newReviews = missingReviews(await db.reviews.toArray(), reviewsRes.data as RemoteReview[]);
  await db.reviews.bulkAdd(newReviews.map((r) => ({ ...r, synced: true })));

  const qRes = await c.from('imported_questions').select('id,module_id,data');
  if (qRes.error) throw new Error(`Error al descargar preguntas: ${qRes.error.message}`);
  const known = new Set([
    ...repositoryIds,
    ...(await db.localQuestions.toCollection().primaryKeys()),
  ]);
  const { questions, invalid } = missingQuestions(known, qRes.data as RemoteQuestion[]);
  const now = new Date().toISOString();
  await db.localQuestions.bulkAdd(
    questions.map((q) => ({
      id: q.id,
      moduleId: q.moduleId,
      question: q,
      importedAt: now,
      synced: true,
    })),
  );

  return {
    pushedReviews: pending.length,
    pulledReviews: newReviews.length,
    pushedQuestions: localQs.length,
    pulledQuestions: questions.length,
    invalidQuestions: invalid,
  };
}

/** Private storage bucket with the study notes (PDF). Only allowed users can read it. */
const NOTES_BUCKET = 'apuntes';
/** Signed links last a few hours: enough for a study session without leaving the page. */
const NOTES_LINK_SECONDS = 4 * 60 * 60;

export interface RemoteNote {
  path: string;
  url: string;
}

export interface RemoteNotes {
  notes: RemoteNote[];
  /** Readable titles from the index file (keys are ASCII, titles keep their accents). */
  titles: Map<string, string>;
}

/** Lists every PDF in the notes bucket (folders included) with a temporary signed link. */
/** Last listing, reused while its links are still valid (the page opens instantly again). */
let notesCache: { email: string; until: number; result: RemoteNotes } | null = null;
/** Reuse the links only while they have at least half an hour left. */
const NOTES_CACHE_MS = (NOTES_LINK_SECONDS - 30 * 60) * 1000;

/**
 * Lists every PDF in the notes bucket with a temporary signed link. The file list comes from
 * the titles index (one request); only without an index are the folders walked.
 */
export async function listNotes(): Promise<RemoteNotes> {
  const c = await client();
  if (!c) throw new Error('Los apuntes necesitan Supabase configurado.');
  const { data: session } = await c.auth.getSession();
  const email = session.session?.user.email;
  if (!email) throw new Error('Inicia sesión para ver los apuntes.');
  if (notesCache && notesCache.email === email && notesCache.until > Date.now())
    return notesCache.result;
  const bucket = c.storage.from(NOTES_BUCKET);

  let titles = new Map<string, string>();
  const index = await bucket.download(NOTES_INDEX);
  if (index.data) {
    try {
      titles = parseNotesIndex(JSON.parse(await index.data.text()));
    } catch {
      titles = new Map();
    }
  }
  const paths = titles.size ? [...titles.keys()] : await walkNotes(bucket);
  if (!paths.length) return { notes: [], titles };

  const signed = await bucket.createSignedUrls(paths, NOTES_LINK_SECONDS);
  if (signed.error) throw new Error(signed.error.message);
  // A file listed in the index but deleted from the bucket gets no link and is left out.
  const notes = signed.data.flatMap((d) =>
    d.path && d.signedUrl ? [{ path: d.path, url: d.signedUrl }] : [],
  );
  const result = { notes, titles };
  notesCache = { email, until: Date.now() + NOTES_CACHE_MS, result };
  return result;
}

type NotesBucket = ReturnType<SupabaseClient['storage']['from']>;

/** Fallback without an index: lists the folders, each level in parallel. */
async function walkNotes(bucket: NotesBucket): Promise<string[]> {
  const walk = async (prefix: string, depth: number): Promise<string[]> => {
    const { data, error } = await bucket.list(prefix, { limit: 1000 });
    if (error) throw new Error(error.message);
    const nested = await Promise.all(
      data.map((item) => {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        // Folders come back without an id.
        if (item.id === null) return depth < 4 ? walk(path, depth + 1) : Promise.resolve([]);
        return Promise.resolve(/\.pdf$/i.test(item.name) ? [path] : []);
      }),
    );
    return nested.flat();
  };
  return walk('', 0);
}

/** Excerpts of the notes for each question, downloaded once per user and shared by callers. */
let questionNotesCache: { email: string; promise: Promise<Map<string, QuestionNote[]>> } | null =
  null;

/**
 * Downloads fragmentos.json from the notes bucket (the excerpts of the notes that explain each
 * question). Without the file the result is empty; a failed download is retried next time.
 */
export async function loadQuestionNotes(): Promise<Map<string, QuestionNote[]>> {
  const c = await client();
  if (!c) throw new Error('Los apuntes necesitan Supabase configurado.');
  const { data: session } = await c.auth.getSession();
  const email = session.session?.user.email;
  if (!email) throw new Error('Inicia sesión para ver los apuntes.');
  if (questionNotesCache?.email === email) return questionNotesCache.promise;
  const promise = (async () => {
    const { data, error } = await c.storage.from(NOTES_BUCKET).download(QUESTION_NOTES);
    if (!data) {
      // A missing file just means there are no excerpts yet.
      if (error && !/not.?found|404|400/i.test(`${error.name} ${error.message}`))
        throw new Error(error.message);
      return new Map<string, QuestionNote[]>();
    }
    try {
      return parseQuestionNotes(JSON.parse(await data.text()));
    } catch {
      return new Map<string, QuestionNote[]>();
    }
  })();
  const entry = { email, promise };
  questionNotesCache = entry;
  promise.catch(() => {
    if (questionNotesCache === entry) questionNotesCache = null;
  });
  return promise;
}
