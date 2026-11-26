import { mulberry32, type Rng } from '../domain/random';

/**
 * How a free-text answer is normalised before comparing it with the expected value.
 * - ip: dotted IPv4, leading zeros ignored
 * - int: integer, spaces and thousands separators ignored
 * - bin: binary number, leading zeros ignored
 * - bits: binary pattern of an exact width (spaces ignored)
 * - hex / oct: number in that base, prefixes (0x, 0o) and leading zeros ignored
 * - perm: Unix permissions such as rw-r--r-- (a leading file-type character is ignored)
 * - text: trimmed, inner whitespace collapsed
 */
export type FieldKind = 'ip' | 'int' | 'bin' | 'bits' | 'hex' | 'oct' | 'perm' | 'text';

export interface Field {
  key: string;
  label: string;
  expected: string;
  kind: FieldKind;
  placeholder?: string;
}

export interface Exercise {
  generatorId: string;
  variant: string;
  seed: number;
  /** Markdown. */
  prompt: string;
  /** Free-text answers. */
  fields?: Field[];
  /** Multiple choice answer (one correct option). */
  choices?: { options: string[]; correct: number };
  /** Markdown, step by step. */
  solution: string;
}

export interface GeneratorVariant {
  id: string;
  label: string;
}

export interface Generator {
  id: string;
  name: string;
  description: string;
  /** Syllabus module the exercise belongs to; absent for psychometric practice. */
  moduleId?: string;
  topicId?: string;
  variants: GeneratorVariant[];
  generate(seed: number, variant: string): Exercise;
}

export const rngFor = (seed: number): Rng => mulberry32(seed);

export function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]!;
}

function stripBase(s: string, prefix: RegExp, valid: RegExp): string | null {
  const v = s.trim().replace(/\s+/g, '').replace(prefix, '');
  if (!v || !valid.test(v)) return null;
  return v.replace(/^0+(?=.)/, '').toUpperCase();
}

/** Normalised form of an answer, or null when it is not valid for its kind. */
export function normalizeAnswer(kind: FieldKind, raw: string): string | null {
  const s = raw.trim();
  switch (kind) {
    case 'ip': {
      const parts = s.replace(/\s+/g, '').split('.');
      if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255))
        return null;
      return parts.map(Number).join('.');
    }
    case 'int': {
      const v = s.replace(/[\s.\u00a0\u202f]/g, '');
      return /^[-+]?\d+$/.test(v) ? String(Number(v)) : null;
    }
    case 'bin':
      return stripBase(s, /^0b/i, /^[01]+$/);
    case 'bits': {
      const v = s.replace(/\s+/g, '');
      return /^[01]+$/.test(v) ? v : null;
    }
    case 'hex':
      return stripBase(s, /^0x/i, /^[0-9a-f]+$/i);
    case 'oct':
      return stripBase(s, /^0o/i, /^[0-7]+$/);
    case 'perm': {
      let v = s.replace(/\s+/g, '');
      if (v.length === 10) v = v.slice(1);
      return /^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(v) ? v : null;
    }
    case 'text':
      return s.replace(/\s+/g, ' ');
  }
}

export function checkField(field: Field, input: string): boolean {
  const got = normalizeAnswer(field.kind, input);
  return got !== null && got === normalizeAnswer(field.kind, field.expected);
}

/** Unique options with the correct one first, then shuffled deterministically. */
export function buildChoices(
  correct: string,
  distractors: readonly string[],
  fallback: readonly string[],
  rng: Rng,
  size = 4,
): { options: string[]; correct: number } {
  const unique: string[] = [correct];
  for (const d of [...distractors, ...fallback]) {
    if (unique.length >= size) break;
    if (!unique.includes(d)) unique.push(d);
  }
  const options = unique.slice();
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return { options, correct: options.indexOf(correct) };
}

/** Markdown table helper. */
export function mdTable(header: string[], rows: (string | number)[][]): string {
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}
