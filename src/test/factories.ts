import type { Question } from '../schemas/content';

export function makeQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: 'bd-001',
    moduleId: 'bd',
    topicId: 'consultas',
    stem: '¿Qué cláusula filtra grupos?',
    options: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'],
    correct: 1,
    explanation: 'HAVING filtra grupos después de GROUP BY.',
    difficulty: 1,
    tags: ['sql'],
    source: { type: 'ai' },
    status: 'unverified',
    ...overrides,
  };
}
