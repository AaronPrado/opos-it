import { randomInt, type Rng } from '../domain/random';
import { mdTable, pick, rngFor, type Exercise, type FieldKind, type Generator } from './types';

export type Base = 2 | 8 | 10 | 16;
const BASE_NAME: Record<Base, string> = {
  2: 'binario',
  8: 'octal',
  10: 'decimal',
  16: 'hexadecimal',
};
const KIND: Record<Base, FieldKind> = { 2: 'bin', 8: 'oct', 10: 'int', 16: 'hex' };

export const toBase = (n: number, base: Base) => n.toString(base).toUpperCase();

function positionalSum(digits: string, base: Base): string {
  const parts = [...digits].map((d, i) => {
    const power = digits.length - 1 - i;
    return `${parseInt(d, base)}·${base}^${power}`;
  });
  return `${parts.join(' + ')} = **${parseInt(digits, base)}**`;
}

function divisions(n: number, base: Base): string {
  if (n === 0) return 'El número es 0.';
  const rows: (string | number)[][] = [];
  let v = n;
  while (v > 0) {
    rows.push([v, base, Math.floor(v / base), toBase(v % base, base)]);
    v = Math.floor(v / base);
  }
  return `${mdTable(['Dividendo', 'Divisor', 'Cociente', 'Resto'], rows)}\n\nSe leen los restos de abajo arriba: **${toBase(n, base)}**.`;
}

function grouping(n: number, from: Base, to: Base): string {
  const bin = n.toString(2);
  if (from === 2 || to === 2) {
    const size = (from === 2 ? to : from) === 16 ? 4 : 3;
    const padded = bin.padStart(Math.ceil(bin.length / size) * size, '0');
    const groups = padded.match(new RegExp(`.{${size}}`, 'g'))!;
    const other = from === 2 ? to : from;
    return (
      `Cada cifra ${BASE_NAME[other]} equivale a ${size} bits. Agrupando de derecha a izquierda:\n\n` +
      mdTable(
        ['Bits', ...groups],
        [[BASE_NAME[other], ...groups.map((g) => toBase(parseInt(g, 2), other))]],
      ) +
      `\n\nResultado: **${toBase(n, to)}**.`
    );
  }
  // 8 <-> 16 through binary
  return (
    `Se pasa por binario: ${toBase(n, from)} (${BASE_NAME[from]}) = ${bin} (binario), y después se agrupa en bloques de ${to === 16 ? 4 : 3} bits ` +
    `de derecha a izquierda: **${toBase(n, to)}**.`
  );
}

export function conversionSteps(n: number, from: Base, to: Base): string {
  const digits = toBase(n, from);
  if (from === 10) return divisions(n, to);
  if (to === 10) return `Suma de cada cifra por su peso:\n\n${positionalSum(digits, from)}`;
  return grouping(n, from, to);
}

function generate(seed: number, variant: string): Exercise {
  const rng: Rng = rngFor(seed);
  const max = variant === 'hard' ? 65535 : variant === 'medium' ? 4095 : 255;
  const n = randomInt(variant === 'easy' ? 5 : 16, max, rng);
  const bases: Base[] = [2, 8, 10, 16];
  const from = pick(bases, rng);
  const to = pick(
    bases.filter((b) => b !== from),
    rng,
  );
  return {
    generatorId: 'bases',
    variant,
    seed,
    prompt: `Convierte el número **${toBase(n, from)}** en ${BASE_NAME[from]} (base ${from}) a ${BASE_NAME[to]} (base ${to}).`,
    fields: [
      { key: 'result', label: `Resultado en base ${to}`, expected: toBase(n, to), kind: KIND[to] },
    ],
    solution: conversionSteps(n, from, to),
  };
}

export const basesGenerator: Generator = {
  id: 'bases',
  name: 'Conversión de bases',
  description: 'Conversiones entre binario, octal, decimal y hexadecimal con los pasos.',
  moduleId: 'si',
  topicId: 'numeracion',
  variants: [
    { id: 'easy', label: 'Hasta 255' },
    { id: 'medium', label: 'Hasta 4095' },
    { id: 'hard', label: 'Hasta 65535' },
  ],
  generate,
};
