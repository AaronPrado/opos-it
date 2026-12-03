import { describe, expect, it } from 'vitest';
import {
  checkQuestionNotes,
  groupNotes,
  isAiNote,
  noteTitle,
  parseNotesIndex,
  parseQuestionNotes,
  pdfPageLink,
  storageKey,
} from './notes';

const MODULES = [
  { id: 'si', name: 'Sistemas informáticos' },
  { id: 'bd', name: 'Bases de datos' },
];

describe('noteTitle', () => {
  it('drops the number prefix and the extension and restores the colon', () => {
    expect(noteTitle('comunes/bdd/02-Modelo entidad-relación_ ejemplos y ejercicios.pdf')).toBe(
      'Modelo entidad-relación: ejemplos y ejercicios',
    );
  });

  it('drops the AI mark from the name', () => {
    expect(noteTitle('ia/01-Sistemas de numeración y codificación (IA).pdf')).toBe(
      'Sistemas de numeración y codificación',
    );
  });
});

describe('groupNotes', () => {
  const files = [
    { path: 'ia/01-Numeración (IA).pdf' },
    { path: 'comunes/bdd/10-Diez.pdf' },
    { path: 'comunes/bdd/02-Dos.pdf' },
    { path: 'otra/01-Suelto.pdf' },
    { path: 'comunes/sistemas/01-Hardware.pdf' },
    { path: 'comunes/sistemas/notas.txt' },
  ];
  const groups = groupNotes(files, MODULES);

  it('orders the groups like the syllabus, with unknown folders after and AI notes last', () => {
    expect(groups.map((g) => g.folder)).toEqual(['comunes/sistemas', 'comunes/bdd', 'otra', 'ia']);
  });

  it('labels the groups with the module name', () => {
    expect(groups.map((g) => g.label)).toEqual([
      'Sistemas informáticos',
      'Bases de datos',
      'otra',
      'Complementos escritos por IA',
    ]);
  });

  it('sorts files by their numeric prefix and ignores files that are not PDF', () => {
    expect(groups[1]!.entries.map((e) => e.title)).toEqual(['Dos', 'Diez']);
    expect(groups[0]!.entries).toHaveLength(1);
  });

  it('marks the AI notes', () => {
    expect(groups[3]!.entries[0]!.ai).toBe(true);
    expect(groups[0]!.entries[0]!.ai).toBe(false);
  });
});

describe('titles index', () => {
  it('turns a path into a storage key without accents', () => {
    expect(storageKey('comunes/bdd/02-Modelo entidad-relación, ñandú.pdf')).toBe(
      'comunes/bdd/02-Modelo entidad-relacion, nandu.pdf',
    );
  });

  it('reads the titles and ignores malformed entries', () => {
    const titles = parseNotesIndex({ titles: { 'a/01-x.pdf': 'Relación', 'a/02-y.pdf': 3 } });
    expect([...titles]).toEqual([['a/01-x.pdf', 'Relación']]);
    expect(parseNotesIndex(null).size).toBe(0);
    expect(parseNotesIndex({ titles: 'no' }).size).toBe(0);
  });

  it('uses the title from the index when there is one', () => {
    const titles = new Map([
      ['comunes/bdd/02-Modelo entidad-relacion.pdf', 'Modelo entidad-relación'],
    ]);
    const groups = groupNotes(
      [{ path: 'comunes/bdd/02-Modelo entidad-relacion.pdf' }, { path: 'comunes/bdd/03-Otro.pdf' }],
      MODULES,
      titles,
    );
    expect(groups[0]!.entries.map((e) => e.title)).toEqual(['Modelo entidad-relación', 'Otro']);
  });
});

describe('parseQuestionNotes', () => {
  const ok = { path: 'comunes/bdd/01-Uno.pdf', page: 3, excerpt: 'Texto inventado de prueba.' };

  it('reads the excerpts of each question', () => {
    const notes = parseQuestionNotes({ version: 1, fragments: { 'bd-001': [ok] } });
    expect(notes.get('bd-001')).toEqual([ok]);
  });

  it('drops malformed entries and questions left without any', () => {
    const notes = parseQuestionNotes({
      fragments: {
        'bd-001': [
          ok,
          { path: 'x.pdf', page: 0, excerpt: 'a' },
          { path: '', page: 1, excerpt: 'a' },
        ],
        'bd-002': [{ path: 'x.pdf', page: 1.5, excerpt: 'a' }],
        'bd-003': [{ path: 'x.pdf', page: 1, excerpt: '   ' }],
        'bd-004': [{ path: 'x.pdf', page: 1, excerpt: 'a'.repeat(901) }],
        'bd-005': 'no es una lista',
        'bd-006': [null, 7],
      },
    });
    expect([...notes.keys()]).toEqual(['bd-001']);
    expect(notes.get('bd-001')).toHaveLength(1);
  });

  it('keeps at most two excerpts per question and trims them', () => {
    const notes = parseQuestionNotes({
      fragments: { q: [ok, { ...ok, page: 4, excerpt: '  dos  ' }, { ...ok, page: 5 }] },
    });
    expect(notes.get('q')!.map((n) => n.page)).toEqual([3, 4]);
    expect(notes.get('q')![1]!.excerpt).toBe('dos');
  });

  it('returns an empty map for anything that is not an excerpts file', () => {
    for (const json of [null, 1, 'x', [], {}, { fragments: [] }, { fragments: 'x' }])
      expect(parseQuestionNotes(json).size).toBe(0);
  });
});

describe('checkQuestionNotes', () => {
  const ids = new Set(['bd-001', 'bd-002']);
  const pdfs = new Set(['comunes/bdd/01-Uno.pdf']);
  const entry = { path: 'comunes/bdd/01-Uno.pdf', page: 2, excerpt: 'Fragmento inventado.' };

  it('accepts a valid file', () => {
    expect(checkQuestionNotes({ 'bd-001': [entry] }, ids, pdfs)).toEqual([]);
  });

  it('reports unknown questions and PDFs', () => {
    const errors = checkQuestionNotes(
      { 'bd-999': [entry], 'bd-002': [{ ...entry, path: 'comunes/bdd/09-Otro.pdf' }] },
      ids,
      pdfs,
    );
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/bd-999.*no existe/);
    expect(errors[1]).toMatch(/bd-002.*09-Otro\.pdf/);
  });

  it('reports invalid pages, also beyond the page count when it is known', () => {
    for (const page of [0, -1, 1.5, '2', undefined])
      expect(checkQuestionNotes({ 'bd-001': [{ ...entry, page }] }, ids, pdfs)).toHaveLength(1);
    const counts = new Map([['comunes/bdd/01-Uno.pdf', 3]]);
    expect(checkQuestionNotes({ 'bd-001': [{ ...entry, page: 3 }] }, ids, counts)).toEqual([]);
    expect(checkQuestionNotes({ 'bd-001': [{ ...entry, page: 4 }] }, ids, counts)).toHaveLength(1);
  });

  it('reports empty and too long excerpts', () => {
    expect(checkQuestionNotes({ 'bd-001': [{ ...entry, excerpt: ' ' }] }, ids, pdfs)[0]).toMatch(
      /vacío/,
    );
    expect(
      checkQuestionNotes({ 'bd-001': [{ ...entry, excerpt: 'x'.repeat(901) }] }, ids, pdfs)[0],
    ).toMatch(/901 caracteres/);
  });

  it('reports empty lists, too many excerpts and a malformed file', () => {
    expect(checkQuestionNotes({ 'bd-001': [] }, ids, pdfs)).toHaveLength(1);
    expect(checkQuestionNotes({ 'bd-001': [entry, entry, entry] }, ids, pdfs)).toHaveLength(1);
    expect(checkQuestionNotes([], ids, pdfs)).toHaveLength(1);
  });
});

describe('pdfPageLink', () => {
  it('adds the page to the link, replacing any previous fragment', () => {
    expect(pdfPageLink('https://x.test/a.pdf?token=t', 4)).toBe(
      'https://x.test/a.pdf?token=t#page=4',
    );
    expect(pdfPageLink('https://x.test/a.pdf#page=2', 7)).toBe('https://x.test/a.pdf#page=7');
  });
});

describe('isAiNote', () => {
  it('detects the AI folder and the AI mark in the name', () => {
    expect(isAiNote('ia/01-Algo.pdf')).toBe(true);
    expect(isAiNote('comunes/bdd/01-Algo (IA).pdf')).toBe(true);
    expect(isAiNote('comunes/bdd/01-Algo.pdf')).toBe(false);
  });
});
