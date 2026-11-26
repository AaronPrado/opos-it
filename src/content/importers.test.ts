import { describe, expect, it } from 'vitest';
import { csvToQuestions, parseCsv, parseSource } from './csvImport';
import { parseQuestionsJson } from './jsonImport';
import { makeQuestion } from '../test/factories';
import type { Module } from '../schemas/content';

const modules: Module[] = [
  {
    id: 'bd',
    name: 'BD',
    topics: [
      { id: 'consultas', name: 'C' },
      { id: 'er', name: 'E/R' },
    ],
  },
  { id: 'si', name: 'SI', topics: [{ id: 'redes', name: 'R' }] },
];

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, newlines inside quotes and both separators', () => {
    expect(parseCsv('a,"b,c","d ""e"""\n1,2,3')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['1', '2', '3'],
    ]);
    expect(parseCsv('x;"multi\nline";z\r\n')).toEqual([['x', 'multi\nline', 'z']]);
    expect(parseCsv('\uFEFFa;b\n\n')).toEqual([['a', 'b']]);
  });
});

describe('parseSource', () => {
  it('recognises AI, own and official sources', () => {
    expect(parseSource('IA')).toEqual({ type: 'ai' });
    expect(parseSource('propia')).toEqual({ type: 'own' });
    expect(parseSource('INAP 2019 12')).toEqual({
      type: 'official',
      body: 'INAP',
      year: 2019,
      number: 12,
    });
    expect(parseSource('Junta de Andalucía 2022 #7')).toEqual({
      type: 'official',
      body: 'Junta de Andalucía',
      year: 2022,
      number: 7,
    });
    expect(parseSource('INAP 2019')).toEqual({ type: 'official', body: 'INAP', year: 2019 });
    expect(parseSource('cualquier cosa')).toBeNull();
  });
});

describe('csvToQuestions', () => {
  const csv = [
    'enunciado,A,B,C,D,correcta,modulo,tema,fuente,explicacion',
    '¿Qué cláusula filtra grupos?,WHERE,HAVING,ORDER BY,LIMIT,B,bd,consultas,INAP 2019 12,HAVING filtra grupos.',
    '¿Puerto de SSH?,21,22,23,,b,si,redes,propia,SSH usa el 22.',
    'Sin explicación,a,b,c,,A,bd,er,ia,',
    'Mala,a,b,c,d,E,bd,consultas,ia,x',
    'Tema malo,a,b,c,d,A,bd,nope,ia,x',
  ].join('\n');

  it('converts valid rows, numbering ids after the existing ones', () => {
    const r = csvToQuestions(csv, modules, ['bd-007', 'bd-012', 'si-003']);
    expect(r.questions.map((q) => q.id)).toEqual(['bd-013', 'si-004']);
    expect(r.questions[0]).toMatchObject({
      correct: 1,
      status: 'unverified',
      source: { type: 'official', body: 'INAP', year: 2019, number: 12 },
    });
    expect(r.questions[1]!.options).toEqual(['21', '22', '23']);
    expect(r.errors).toHaveLength(3);
    expect(r.errors.join()).toMatch(/Fila 3: falta la explicación/);
    expect(r.errors.join()).toMatch(/Fila 4: respuesta correcta "E"/);
    expect(r.errors.join()).toMatch(/Fila 5: .*tema "nope"/);
  });

  it('in CLI mode keeps rows without explanation and reports them', () => {
    const r = csvToQuestions(csv, modules, [], { requireExplanation: false });
    expect(r.missingExplanation).toEqual(['bd-002']);
    expect(r.questions.find((q) => q.id === 'bd-002')?.explanation).toBe('');
  });
});

describe('parseQuestionsJson', () => {
  const existing = new Set(['bd-001']);
  it('accepts a question file, an object with questions or an array', () => {
    const q = makeQuestion({ id: 'bd-050' });
    for (const payload of [{ moduleId: 'bd', questions: [q] }, { questions: [q] }, [q]]) {
      const r = parseQuestionsJson(JSON.stringify(payload), modules, existing);
      expect(r.errors).toEqual([]);
      expect(r.questions).toHaveLength(1);
    }
  });

  it('rejects existing or repeated ids, invalid questions and bad JSON', () => {
    const r = parseQuestionsJson(
      JSON.stringify([
        makeQuestion({ id: 'bd-001' }),
        makeQuestion({ id: 'bd-060' }),
        makeQuestion({ id: 'bd-060' }),
        { id: 'x' },
      ]),
      modules,
      existing,
    );
    expect(r.questions.map((q) => q.id)).toEqual(['bd-060']);
    expect(r.errors).toHaveLength(3);
    expect(parseQuestionsJson('{', modules, existing).errors[0]).toMatch(/JSON no válido/);
    expect(parseQuestionsJson('{}', modules, existing).errors[0]).toMatch(/No se han encontrado/);
  });
});
