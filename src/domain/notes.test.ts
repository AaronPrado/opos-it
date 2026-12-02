import { describe, expect, it } from 'vitest';
import { groupNotes, noteTitle, parseNotesIndex, storageKey } from './notes';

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
