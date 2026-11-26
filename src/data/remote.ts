import type { SupabaseClient } from '@supabase/supabase-js';
import type { OposDb } from './db';
import {
  missingQuestions,
  missingReviews,
  toRemoteReview,
  type RemoteQuestion,
  type RemoteReview,
} from './syncLogic';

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
