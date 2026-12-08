import { describe, expect, it } from 'vitest';
import { correctOptionStandsOut, validateContent, type ContentInput } from './validate';
import { makeQuestion } from '../test/factories';
import type { Question } from '../schemas/content';

const modules = {
  path: 'content/modules.json',
  data: {
    modules: [
      {
        id: 'bd',
        name: 'Bases de datos',
        topics: [
          { id: 'consultas', name: 'Consultas' },
          { id: 'er', name: 'E/R' },
        ],
      },
    ],
  },
};
const exam = {
  path: 'content/exams/x/exam.json',
  data: {
    id: 'x',
    name: 'X',
    organization: 'Org',
    description: '',
    examDate: '2027-02-15',
    scoring: { testMaxPoints: 20, testMinPoints: 8 },
    priorityWeights: { high: 3, medium: 2, low: 1, 'very-low': 0.25 },
    modules: [{ moduleId: 'bd', priority: 'high' }],
    mockDefaults: {
      questionCount: 50,
      minutes: 60,
      optionsPerQuestion: 4,
      penalty: { type: 'standard' },
    },
  },
};

function input(questions: unknown[], extra: Partial<ContentInput> = {}): ContentInput {
  return {
    modules,
    questionFiles: [{ path: 'content/questions/bd.json', data: { moduleId: 'bd', questions } }],
    exams: [exam],
    ...extra,
  };
}

const errorsFor = (questions: unknown[]) => validateContent(input(questions)).errors;

describe('validateContent', () => {
  it('accepts valid content', () => {
    const r = validateContent(
      input([makeQuestion(), makeQuestion({ id: 'bd-002', stem: 'Otra' })]),
    );
    expect(r.errors).toEqual([]);
    expect(r.questionCount).toBe(2);
  });

  it('detects duplicated ids, also across files', () => {
    expect(errorsFor([makeQuestion(), makeQuestion({ stem: 'b' })]).join()).toMatch(
      /id duplicado "bd-001"/,
    );
    const r = validateContent(
      input([makeQuestion()], {
        questionFiles: [
          {
            path: 'content/questions/bd.json',
            data: { moduleId: 'bd', questions: [makeQuestion()] },
          },
          {
            path: 'content/questions/bd2/bd.json',
            data: { moduleId: 'bd', questions: [makeQuestion()] },
          },
        ],
      }),
    );
    expect(r.errors.join()).toMatch(/id duplicado/);
  });

  it('detects answers out of range', () => {
    expect(errorsFor([makeQuestion({ correct: 4 })]).join()).toMatch(/fuera de rango/);
    expect(errorsFor([makeQuestion({ correct: -1 })])).not.toHaveLength(0);
  });

  it('detects repeated options ignoring surrounding and repeated spaces', () => {
    const q = makeQuestion({ options: ['WHERE', 'HAVING', ' WHERE ', 'LIMIT'] });
    expect(errorsFor([q]).join()).toMatch(/opción repetida/);
    const q2 = makeQuestion({ options: ['ORDER BY', 'HAVING', 'ORDER  BY', 'LIMIT'] });
    expect(errorsFor([q2]).join()).toMatch(/opción repetida/);
  });

  it('treats options that differ only in case as different', () => {
    const q = makeQuestion({ options: ['`java`', '`JAVA`', '`Java`'], correct: 0 });
    expect(errorsFor([q])).toEqual([]);
  });

  it('detects empty fields', () => {
    expect(errorsFor([makeQuestion({ stem: '   ' })]).join()).toMatch(/stem: no puede estar vacío/);
    expect(errorsFor([makeQuestion({ explanation: '' })]).join()).toMatch(/explanation/);
    expect(errorsFor([makeQuestion({ options: ['a', '', 'c'] })]).join()).toMatch(/options/);
  });

  it('rejects 2 or 5 options', () => {
    expect(errorsFor([makeQuestion({ options: ['a', 'b'], correct: 0 })])).not.toHaveLength(0);
    expect(errorsFor([makeQuestion({ options: ['a', 'b', 'c', 'd', 'e'] })])).not.toHaveLength(0);
  });

  it('detects unknown modules and topics', () => {
    expect(errorsFor([makeQuestion({ topicId: 'nope' })]).join()).toMatch(/tema "nope"/);
    expect(errorsFor([makeQuestion({ moduleId: 'zz' })]).join()).toMatch(/moduleId "zz"/);
  });

  it('does not allow AI questions marked as verified without a review', () => {
    const q: Question = makeQuestion({ status: 'verified' });
    expect(errorsFor([q]).join()).toMatch(/IA solo puede estar verificada/);
    expect(errorsFor([{ ...q, review: { by: 'ana', at: '2026-12-01' } }])).toEqual([]);
  });

  it('warns when the correct option is much longer than the others', () => {
    const long = makeQuestion({
      options: [
        'Sí',
        'No',
        'Solo a veces, cuando se cumplen ciertas condiciones concretas',
        'Nunca',
      ],
      correct: 2,
    });
    expect(validateContent(input([long])).warnings.join()).toMatch(/mucho más larga/);
    expect(correctOptionStandsOut(['A', 'AAAA', 'MX', 'PTR'], 1)).toBe(false);
    expect(correctOptionStandsOut(['uno largo de verdad', 'dos', 'tres'], 1)).toBe(false);
  });

  it('warns about repeated stems', () => {
    const r = validateContent(input([makeQuestion(), makeQuestion({ id: 'bd-002' })]));
    expect(r.warnings.join()).toMatch(/mismo enunciado/);
  });

  it('checks the file name and the exam profile modules', () => {
    const r = validateContent({
      modules,
      questionFiles: [
        { path: 'content/questions/other.json', data: { moduleId: 'bd', questions: [] } },
      ],
      exams: [{ ...exam, data: { ...exam.data, modules: [{ moduleId: 'zz', priority: 'high' }] } }],
    });
    expect(r.errors.join()).toMatch(/debería llamarse bd.json/);
    expect(r.errors.join()).toMatch(/módulo desconocido "zz"/);
  });
});
