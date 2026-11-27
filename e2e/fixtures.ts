import { test as base, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Every test fails if the page throws or logs an error. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      // Confirmation dialogs are accepted; tests that need to inspect them add their own handler.
      page.on('dialog', (d) => void d.accept().catch(() => undefined));
      await use(errors);
      expect(errors, 'errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

interface Question {
  id: string;
  stem: string;
  options: string[];
  correct: number;
}

/** Repository questions, to answer correctly (or wrongly) on purpose. */
export const QUESTIONS: Question[] = readdirSync(join(import.meta.dirname, '../content/questions'))
  .filter((f) => f.endsWith('.json'))
  .flatMap(
    (f) =>
      JSON.parse(readFileSync(join(import.meta.dirname, '../content/questions', f), 'utf8'))
        .questions,
  );

const normalize = (s: string) =>
  s
    .replace(/```\w*/g, '')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Finds the question being shown by comparing its whole statement (many share a first line). */
export async function currentQuestion(page: Page): Promise<Question> {
  const shown = normalize(await page.getByRole('region', { name: 'Enunciado' }).innerText());
  const q = QUESTIONS.find((x) => normalize(x.stem) === shown);
  if (!q) throw new Error(`Question not found for: ${shown.slice(0, 80)}`);
  return q;
}

/** Display index (0-3) of the correct or of a wrong option for the current question. */
export async function optionIndex(page: Page, which: 'correct' | 'wrong'): Promise<number> {
  const q = await currentQuestion(page);
  const target = normalize(q.options[q.correct]!);
  const texts = await page
    .getByRole('list', { name: 'Opciones' })
    .getByRole('button')
    .allInnerTexts();
  const shown = texts.map((t) =>
    normalize(t.replace(/^[A-D]\s*/, '').replace(/(Correcta|Tu respuesta)$/, '')),
  );
  const idx = shown.findIndex((t) => t === target);
  if (idx < 0) throw new Error(`Correct option not found: ${target}`);
  return which === 'correct' ? idx : (idx + 1) % shown.length;
}

/** Reads all rows of an IndexedDB store of the app. */
export function readStore<T = Record<string, unknown>>(page: Page, store: string): Promise<T[]> {
  return page.evaluate(
    (name) =>
      new Promise<T[]>((resolve) => {
        const req = indexedDB.open('opos-it');
        req.onsuccess = () => {
          const get = req.result.transaction(name).objectStore(name).getAll();
          get.onsuccess = () => resolve(get.result as T[]);
        };
      }),
    store,
  );
}

/** Starts a practice session restricted by the given query string. */
export async function startPractice(page: Page, query: string, count: number) {
  await page.goto(`#/practica?${query}`);
  await page.locator('#count').fill(String(count));
  await page.getByRole('button', { name: /^Empezar/ }).click();
  await expect(page.getByText(new RegExp(`de ${count}$`))).toBeVisible();
}
