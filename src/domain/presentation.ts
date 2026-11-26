import type { Question } from '../schemas/content';
import { shuffle, type Rng, defaultRng } from './random';

/**
 * A question as shown to the user. `order[displayIndex] = originalIndex`, so the
 * stored answer always refers to the original option index in the content file.
 */
export interface PresentedQuestion {
  question: Question;
  order: number[];
}

export interface PresentOptions {
  shuffleOptions: boolean;
  /** If set and lower than the number of options, random wrong options are dropped. */
  maxOptions?: number;
}

export function presentQuestion(
  question: Question,
  { shuffleOptions, maxOptions }: PresentOptions,
  rng: Rng = defaultRng,
): PresentedQuestion {
  let indices = question.options.map((_, i) => i);
  if (maxOptions && maxOptions < indices.length) {
    const wrong = shuffle(
      indices.filter((i) => i !== question.correct),
      rng,
    ).slice(0, maxOptions - 1);
    indices = indices.filter((i) => i === question.correct || wrong.includes(i));
  }
  return { question, order: shuffleOptions ? shuffle(indices, rng) : indices };
}

export const displayedCorrectIndex = (p: PresentedQuestion) => p.order.indexOf(p.question.correct);

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
