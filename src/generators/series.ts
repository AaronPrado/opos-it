import { randomInt, type Rng } from '../domain/random';
import { buildChoices, pick, rngFor, type Exercise, type Generator } from './types';

/** Spanish alphabet used in psychometric tests (27 letters, with Ñ). */
export const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const L = ALPHABET.length;
export const letterAt = (i: number) => ALPHABET[((i % L) + L) % L]!;
export const letterIndex = (c: string) => ALPHABET.indexOf(c);

export interface Series<T> {
  rule: string;
  terms: T[];
  next: T;
  explanation: string;
  /** Plausible wrong answers (other readings of the rule). */
  traps: T[];
}

export type NumberRule =
  | 'arithmetic'
  | 'geometric'
  | 'second-order'
  | 'interleaved'
  | 'alternating-ops'
  | 'fibonacci'
  | 'squares';
export const NUMBER_RULES: NumberRule[] = [
  'arithmetic',
  'geometric',
  'second-order',
  'interleaved',
  'alternating-ops',
  'fibonacci',
  'squares',
];

const nonZero = (min: number, max: number, rng: Rng) => {
  const v = randomInt(min, max, rng);
  return v === 0 ? max : v;
};

export function numberSeries(rule: NumberRule, rng: Rng): Series<number> {
  const terms: number[] = [];
  switch (rule) {
    case 'arithmetic': {
      const a = randomInt(-10, 40, rng);
      const d = nonZero(-9, 12, rng);
      for (let i = 0; i < 7; i++) terms.push(a + i * d);
      const next = terms.pop()!;
      return {
        rule,
        terms,
        next,
        traps: [next + 1, next - d, next + d],
        explanation: `Cada término suma ${d} al anterior: ${terms.at(-1)} ${d < 0 ? '−' : '+'} ${Math.abs(d)} = ${next}.`,
      };
    }
    case 'geometric': {
      const a = randomInt(1, 6, rng);
      const r = pick([2, 3], rng);
      for (let i = 0; i < 7; i++) terms.push(a * r ** i);
      const next = terms.pop()!;
      return {
        rule,
        terms,
        next,
        traps: [next + terms.at(-1)!, next - a, terms.at(-1)! * (r + 1)],
        explanation: `Cada término se multiplica por ${r}: ${terms.at(-1)} × ${r} = ${next}.`,
      };
    }
    case 'second-order': {
      let v = randomInt(1, 20, rng);
      let d = randomInt(1, 5, rng);
      const k = nonZero(1, 4, rng);
      const diffs: number[] = [];
      for (let i = 0; i < 7; i++) {
        terms.push(v);
        diffs.push(d);
        v += d;
        d += k;
      }
      const next = terms.pop()!;
      const lastDiff = diffs[5]!;
      return {
        rule,
        terms,
        next,
        traps: [terms.at(-1)! + diffs[4]!, next + k, next - 1],
        explanation: `Las diferencias entre términos son ${diffs.slice(0, 5).join(', ')}…: aumentan de ${k} en ${k}. La siguiente diferencia es ${lastDiff}: ${terms.at(-1)} + ${lastDiff} = ${next}.`,
      };
    }
    case 'interleaved': {
      const a = randomInt(1, 30, rng);
      const da = nonZero(-5, 6, rng);
      const b = randomInt(1, 30, rng);
      const db = nonZero(-5, 6, rng) * (rng() < 0.5 ? 2 : 1);
      for (let i = 0; i < 8; i++)
        terms.push(i % 2 === 0 ? a + (i / 2) * da : b + ((i - 1) / 2) * db);
      const next = terms.pop()!; // index 7: second series
      return {
        rule,
        terms,
        next,
        traps: [terms.at(-1)! + da, terms.at(-2)! + db, next + 1],
        explanation: `Son dos series intercaladas. Posiciones impares: ${a}, ${a + da}… (${da > 0 ? '+' : '−'}${Math.abs(da)}). Posiciones pares: ${b}, ${b + db}… (${db > 0 ? '+' : '−'}${Math.abs(db)}). El siguiente es de la segunda: ${terms.at(-2)} ${db > 0 ? '+' : '−'} ${Math.abs(db)} = ${next}.`,
      };
    }
    case 'alternating-ops': {
      let v = randomInt(1, 9, rng);
      const add = randomInt(1, 6, rng);
      const mul = pick([2, 3], rng);
      for (let i = 0; i < 7; i++) {
        terms.push(v);
        v = i % 2 === 0 ? v + add : v * mul;
      }
      // Steps: +add, ×mul, +add, ×mul, +add (shown) and then ×mul (the answer).
      const next = terms.pop()!;
      return {
        rule,
        terms,
        next,
        traps: [terms.at(-1)! + add, terms.at(-1)! * mul + add, next + mul],
        explanation: `Se alternan dos operaciones: + ${add} y × ${mul}. El último paso mostrado fue + ${add}, así que toca × ${mul}: ${terms.at(-1)} × ${mul} = ${next}.`,
      };
    }
    case 'fibonacci': {
      const a = randomInt(1, 6, rng);
      const b = randomInt(a, a + 6, rng);
      terms.push(a, b);
      while (terms.length < 7) terms.push(terms.at(-1)! + terms.at(-2)!);
      const next = terms.pop()!;
      return {
        rule,
        terms,
        next,
        traps: [next + 1, terms.at(-1)! * 2, terms.at(-1)! + terms.at(-3)!],
        explanation: `Cada término es la suma de los dos anteriores: ${terms.at(-2)} + ${terms.at(-1)} = ${next}.`,
      };
    }
    case 'squares': {
      const n0 = randomInt(1, 6, rng);
      const c = randomInt(-3, 5, rng);
      const cube = rng() < 0.3;
      const p = cube ? 3 : 2;
      for (let i = 0; i < 7; i++) terms.push((n0 + i) ** p + c);
      const next = terms.pop()!;
      const n = n0 + 6;
      return {
        rule,
        terms,
        next,
        traps: [next + 1, (n - 1) ** p + c + (n - 1), next - 2 * c || next + 2],
        explanation: `Son ${cube ? 'cubos' : 'cuadrados'} ${c === 0 ? '' : `${c > 0 ? 'más' : 'menos'} ${Math.abs(c)}`}: ${n0}^${p}${c ? (c > 0 ? ` + ${c}` : ` − ${-c}`) : ''}, ${n0 + 1}^${p}${c ? (c > 0 ? ` + ${c}` : ` − ${-c}`) : ''}… El siguiente es ${n}^${p}${c ? (c > 0 ? ` + ${c}` : ` − ${-c}`) : ''} = ${next}.`,
      };
    }
  }
}

export type LetterRule = 'step' | 'growing-step' | 'interleaved' | 'two-steps';
export const LETTER_RULES: LetterRule[] = ['step', 'growing-step', 'interleaved', 'two-steps'];

const pos = (c: string) => `${c} (${letterIndex(c) + 1})`;

export function letterSeries(rule: LetterRule, rng: Rng): Series<string> {
  const start = randomInt(0, L - 1, rng);
  const idx: number[] = [];
  let explanation = '';
  switch (rule) {
    case 'step': {
      const k = nonZero(-4, 4, rng);
      for (let i = 0; i < 7; i++) idx.push(start + i * k);
      explanation = `Se avanza ${Math.abs(k)} ${Math.abs(k) === 1 ? 'letra' : 'letras'} ${k > 0 ? 'hacia delante' : 'hacia atrás'} cada vez.`;
      break;
    }
    case 'growing-step': {
      let v = start;
      for (let i = 0; i < 7; i++) {
        idx.push(v);
        v += i + 1;
      }
      explanation = 'Los saltos crecen de uno en uno: +1, +2, +3, +4, +5 y ahora +6.';
      break;
    }
    case 'interleaved': {
      const b = randomInt(0, L - 1, rng);
      const ka = nonZero(-3, 3, rng);
      const kb = nonZero(-3, 3, rng);
      for (let i = 0; i < 8; i++)
        idx.push(i % 2 === 0 ? start + (i / 2) * ka : b + ((i - 1) / 2) * kb);
      explanation = `Son dos series intercaladas: en las posiciones impares se avanza ${ka} y en las pares ${kb}. Toca la segunda serie.`;
      break;
    }
    case 'two-steps': {
      const k1 = randomInt(1, 3, rng);
      const k2 = randomInt(1, 4, rng) + k1;
      let v = start;
      for (let i = 0; i < 7; i++) {
        idx.push(v);
        v += i % 2 === 0 ? k1 : k2;
      }
      explanation = `Se alternan dos saltos: +${k1} y +${k2}.`;
      break;
    }
  }
  const letters = idx.map(letterAt);
  const next = letters.pop()!;
  const n = letterIndex(next);
  return {
    rule,
    terms: letters,
    next,
    traps: [letterAt(n + 1), letterAt(n - 1), letterAt(n + 2)],
    explanation: `${explanation} Con el alfabeto español (27 letras, con Ñ), la siguiente es ${pos(next)}. Si se sale del final, se vuelve a empezar por la A.`,
  };
}

/** Numeric fallbacks for distractors: values close to the answer. */
const near = (n: number) => [n + 1, n - 1, n + 2, n - 2, n + 3, n + 10].map(String);

function generate(seed: number, variant: string): Exercise {
  const rng = rngFor(seed);
  const kind = variant === 'mixed' ? (rng() < 0.6 ? 'numbers' : 'letters') : variant;
  if (kind === 'letters') {
    const s = letterSeries(pick(LETTER_RULES, rng), rng);
    const n = letterIndex(s.next);
    const choices = buildChoices(
      s.next,
      s.traps,
      [letterAt(n - 2), letterAt(n + 3), letterAt(n - 3)],
      rng,
    );
    return {
      generatorId: 'series',
      variant,
      seed,
      prompt: `¿Qué letra continúa la serie?\n\n**${s.terms.join('  ')}  ?**`,
      choices,
      solution: s.explanation,
    };
  }
  const s = numberSeries(pick(NUMBER_RULES, rng), rng);
  const choices = buildChoices(String(s.next), s.traps.map(String), near(s.next), rng);
  return {
    generatorId: 'series',
    variant,
    seed,
    prompt: `¿Qué número continúa la serie?\n\n**${s.terms.join(',  ')},  ?**`,
    choices,
    solution: s.explanation,
  };
}

export const seriesGenerator: Generator = {
  id: 'series',
  name: 'Psicotécnico: series',
  description: 'Series numéricas y de letras para entrenar el ritmo de la prueba psicotécnica.',

  variants: [
    { id: 'mixed', label: 'Números y letras' },
    { id: 'numbers', label: 'Solo números' },
    { id: 'letters', label: 'Solo letras' },
  ],
  generate,
};
