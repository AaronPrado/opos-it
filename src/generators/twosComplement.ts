import { randomInt, type Rng } from '../domain/random';
import { pick, rngFor, type Exercise, type Generator } from './types';

/** N-bit two's complement pattern of a value in range. */
export function toTwos(value: number, bits: number): string {
  const mod = 2 ** bits;
  return (((value % mod) + mod) % mod).toString(2).padStart(bits, '0');
}

export function fromTwos(pattern: string): number {
  const bits = pattern.length;
  const raw = parseInt(pattern, 2);
  return pattern[0] === '1' ? raw - 2 ** bits : raw;
}

const invert = (p: string) => [...p].map((b) => (b === '1' ? '0' : '1')).join('');
const group = (p: string) => p.replace(/(.{4})(?=.)/g, '$1 ');

function toBinary(seed: number, rng: Rng, bits: number): Exercise {
  const min = -(2 ** (bits - 1));
  const max = 2 ** (bits - 1) - 1;
  const value = rng() < 0.75 ? randomInt(min, -1, rng) : randomInt(0, max, rng);
  const result = toTwos(value, bits);
  let solution: string;
  if (value >= 0) {
    solution = `El número es positivo: su representación es el binario natural con ${bits} bits: **${group(result)}** (el bit de signo queda a 0).`;
  } else {
    const abs = toTwos(-value, bits);
    const inv = invert(abs);
    solution = [
      `1. Valor absoluto ${-value} en binario con ${bits} bits: \`${group(abs)}\`.`,
      `2. Se invierten los bits (complemento a uno): \`${group(inv)}\`.`,
      `3. Se suma 1: **\`${group(result)}\`**.`,
      `\nComprobación: −2^${bits - 1} + ${parseInt(result.slice(1), 2)} = ${value}.`,
    ].join('\n');
  }
  return {
    generatorId: 'twos-complement',
    variant: 'to-binary',
    seed,
    prompt: `Representa el número decimal **${value}** en complemento a dos con **${bits} bits**.`,
    fields: [
      {
        key: 'bits',
        label: `Patrón de ${bits} bits`,
        expected: result,
        kind: 'bits',
        placeholder: '0'.repeat(bits),
      },
    ],
    solution,
  };
}

function toDecimal(seed: number, rng: Rng, bits: number): Exercise {
  const pattern = Array.from({ length: bits }, (_, i) =>
    i === 0 ? (rng() < 0.75 ? '1' : '0') : rng() < 0.5 ? '1' : '0',
  ).join('');
  const value = fromTwos(pattern);
  const solution =
    pattern[0] === '0'
      ? `El bit de signo es 0: es positivo y vale lo mismo que en binario natural: **${value}**.`
      : [
          `El bit de signo es 1: es negativo. Dos formas equivalentes:`,
          `- Peso negativo del bit de signo: −2^${bits - 1} + ${parseInt(pattern.slice(1), 2)} = **${value}**.`,
          `- Invertir y sumar 1 da el valor absoluto: \`${group(invert(pattern))}\` + 1 = \`${group(toTwos(-value, bits))}\` = ${-value}, luego el número es **${value}**.`,
        ].join('\n');
  return {
    generatorId: 'twos-complement',
    variant: 'to-decimal',
    seed,
    prompt: `¿Qué número decimal representa el patrón **\`${group(pattern)}\`** interpretado en complemento a dos con ${bits} bits?`,
    fields: [{ key: 'value', label: 'Valor decimal', expected: String(value), kind: 'int' }],
    solution,
  };
}

function range(seed: number, rng: Rng): Exercise {
  const bits = pick([4, 5, 6, 7, 8, 10, 12, 16], rng);
  const min = -(2 ** (bits - 1));
  const max = 2 ** (bits - 1) - 1;
  return {
    generatorId: 'twos-complement',
    variant: 'range',
    seed,
    prompt: `¿Cuál es el rango de enteros representable en complemento a dos con **${bits} bits**?`,
    fields: [
      { key: 'min', label: 'Mínimo', expected: String(min), kind: 'int' },
      { key: 'max', label: 'Máximo', expected: String(max), kind: 'int' },
    ],
    solution: `Con n bits el rango es [−2^(n−1), 2^(n−1) − 1] = [−2^${bits - 1}, 2^${bits - 1} − 1] = **[${min}, ${max}]**. Hay un negativo más que positivos porque el 0 usa un patrón con el bit de signo a 0.`,
  };
}

export const twosComplementGenerator: Generator = {
  id: 'twos-complement',
  name: 'Complemento a dos',
  description: 'De decimal a complemento a dos con N bits, al revés y rangos.',
  moduleId: 'si',
  topicId: 'numeracion',
  variants: [
    { id: 'to-binary', label: 'Decimal a complemento a dos' },
    { id: 'to-decimal', label: 'Complemento a dos a decimal' },
    { id: 'range', label: 'Rango con N bits' },
  ],
  generate(seed, variant) {
    const rng = rngFor(seed);
    if (variant === 'range') return range(seed, rng);
    const bits = pick([4, 6, 8, 8, 8, 12, 16], rng);
    return variant === 'to-decimal' ? toDecimal(seed, rng, bits) : toBinary(seed, rng, bits);
  },
};
