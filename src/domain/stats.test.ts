import { describe, expect, it } from 'vitest';
import { accuracyIndex, formatRate } from './stats';
import { daysUntil } from './dates';

describe('accuracyIndex', () => {
  it('aggregates by module and topic, excluding blanks from the rate', () => {
    const idx = accuracyIndex([
      { moduleId: 'bd', topicId: 'er', questionId: 'a', chosen: 1, correct: true },
      { moduleId: 'bd', topicId: 'er', questionId: 'b', chosen: 0, correct: false },
      { moduleId: 'bd', topicId: 'nosql', questionId: 'c', chosen: null, correct: false },
      { moduleId: 'si', topicId: 'redes', questionId: 'd', chosen: 2, correct: true },
    ]);
    expect(idx.byModule.get('bd')).toEqual({
      answered: 3,
      correct: 1,
      wrong: 1,
      blank: 1,
      rate: 0.5,
    });
    expect(idx.byTopic.get('bd/nosql')?.rate).toBeNull();
    expect(idx.byModule.get('si')?.rate).toBe(1);
    expect(formatRate(0.666)).toBe('67 %');
    expect(formatRate(null)).toBe('—');
  });
});

describe('daysUntil', () => {
  it('counts calendar days', () => {
    expect(daysUntil('2027-02-15', new Date(2026, 10, 26, 23, 59))).toBe(81);
    expect(daysUntil('2027-02-15', new Date(2027, 1, 15, 8))).toBe(0);
  });
});

describe('formatClock', () => {
  it('formats remaining time', async () => {
    const { formatClock } = await import('./dates');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-5000)).toBe('00:00');
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(61_000)).toBe('01:01');
    expect(formatClock(3_600_000)).toBe('1:00:00');
    expect(formatClock(5_025_000)).toBe('1:23:45');
  });
});
