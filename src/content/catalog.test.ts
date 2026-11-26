import { describe, expect, it } from 'vitest';
import { buildCatalog, profileModules } from './catalog';
import { toggle } from '../domain/list';
import { formatDate } from '../domain/dates';

const catalog = buildCatalog({
  modules: {
    modules: [
      { id: 'si', name: 'SI', topics: [{ id: 'redes', name: 'Redes' }] },
      { id: 'bd', name: 'BD', topics: [{ id: 'er', name: 'E/R' }] },
    ],
  },
  questionFiles: [],
  exams: [
    {
      id: 'p',
      name: 'Perfil',
      organization: 'Org',
      description: '',
      examDate: '2027-02-15',
      scoring: { testMaxPoints: 20, testMinPoints: 8 },
      priorityWeights: { high: 3, medium: 2, low: 1, 'very-low': 0.25 },
      modules: [
        { moduleId: 'bd', priority: 'medium' },
        { moduleId: 'si', priority: 'high', optional: true },
        { moduleId: 'zz', priority: 'low' },
      ],
      mockDefaults: {
        questionCount: 10,
        minutes: 10,
        optionsPerQuestion: 4,
        penalty: { type: 'none' },
      },
    },
  ],
});

describe('profileModules', () => {
  it('keeps profile order, skips unknown modules and applies user overrides', () => {
    const exam = catalog.examsById.get('p')!;
    const mods = profileModules(catalog, exam, { bd: 'low' });
    expect(mods.map((m) => [m.module.id, m.priority, m.weight, m.optional])).toEqual([
      ['bd', 'low', 1, false],
      ['si', 'high', 3, true],
    ]);
  });
});

describe('small helpers', () => {
  it('toggle adds and removes values without mutating', () => {
    const list = ['a'];
    expect(toggle(list, 'b')).toEqual(['a', 'b']);
    expect(toggle(list, 'a')).toEqual([]);
    expect(list).toEqual(['a']);
  });
  it('formatDate writes Spanish long dates', () => {
    expect(formatDate('2027-02-15')).toMatch(/15 de febrero de 2027/);
  });
});
