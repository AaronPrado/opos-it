import { describe, expect, it } from 'vitest';
import { validateContent } from './validate';
import { buildCatalog } from './catalog';
import { loadContentFiles } from '../../scripts/content-files';

describe('repository content', () => {
  const input = loadContentFiles();

  it('passes validation', () => {
    expect(validateContent(input).errors).toEqual([]);
  });

  it('builds a catalog where AI questions are never verified without review', () => {
    const catalog = buildCatalog({
      modules: input.modules.data,
      questionFiles: input.questionFiles.map((f) => f.data),
      exams: input.exams.map((f) => f.data),
    });
    expect(catalog.exams.length).toBeGreaterThan(0);
    for (const q of catalog.questions)
      if (q.source.type === 'ai' && q.status === 'verified') expect(q.review).toBeDefined();
  });
});
