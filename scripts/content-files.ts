import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ContentInput, RawFile } from '../src/content/validate';

export const ROOT = join(import.meta.dirname, '..');
export const CONTENT_DIR = join(ROOT, 'content');

function readJson(path: string): RawFile {
  const rel = relative(ROOT, path);
  try {
    return { path: rel, data: JSON.parse(readFileSync(path, 'utf8')) };
  } catch (e) {
    return { path: rel, data: { __parseError: (e as Error).message } };
  }
}

export function loadContentFiles(contentDir = CONTENT_DIR): ContentInput {
  const questionsDir = join(contentDir, 'questions');
  const examsDir = join(contentDir, 'exams');
  return {
    modules: readJson(join(contentDir, 'modules.json')),
    questionFiles: existsSync(questionsDir)
      ? readdirSync(questionsDir)
          .filter((f) => f.endsWith('.json'))
          .sort()
          .map((f) => readJson(join(questionsDir, f)))
      : [],
    exams: existsSync(examsDir)
      ? readdirSync(examsDir)
          .filter((d) => existsSync(join(examsDir, d, 'exam.json')))
          .sort()
          .map((d) => readJson(join(examsDir, d, 'exam.json')))
      : [],
  };
}
