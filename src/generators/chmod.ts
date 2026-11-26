import { randomInt, type Rng } from '../domain/random';
import { mdTable, pick, rngFor, type Exercise, type Generator } from './types';

export function digitToSym(d: number): string {
  return `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
}
export const octToSym = (oct: string) => [...oct].map((c) => digitToSym(Number(c))).join('');
export function symToOct(sym: string): string {
  return [0, 3, 6]
    .map((i) => {
      const t = sym.slice(i, i + 3);
      return (t[0] === 'r' ? 4 : 0) + (t[1] === 'w' ? 2 : 0) + (t[2] === 'x' ? 1 : 0);
    })
    .join('');
}

/** Permissions of a new file (base 666) or directory (base 777) after applying a umask. */
export function applyUmask(umask: string, type: 'file' | 'dir'): string {
  const base = type === 'file' ? 0o666 : 0o777;
  return (base & ~parseInt(umask, 8) & 0o777).toString(8).padStart(3, '0');
}

const COMMON = [
  '755',
  '644',
  '700',
  '600',
  '750',
  '640',
  '775',
  '664',
  '711',
  '444',
  '555',
  '777',
  '751',
  '754',
  '640',
];

function randomPerm(rng: Rng): string {
  return rng() < 0.6
    ? pick(COMMON, rng)
    : Array.from({ length: 3 }, () => randomInt(0, 7, rng)).join('');
}

const WHO = ['Propietario (u)', 'Grupo (g)', 'Otros (o)'];

function table(oct: string): string {
  return mdTable(
    ['', ...WHO],
    [
      ['Simbólico', ...[0, 1, 2].map((i) => `\`${digitToSym(Number(oct[i]))}\``)],
      [
        'Suma (r=4, w=2, x=1)',
        ...[0, 1, 2].map((i) => {
          const d = Number(oct[i]);
          const parts = [d & 4 ? '4' : '', d & 2 ? '2' : '', d & 1 ? '1' : ''].filter(Boolean);
          return `${parts.join('+') || '0'} = ${d}`;
        }),
      ],
    ],
  );
}

function generate(seed: number, variant: string): Exercise {
  const rng = rngFor(seed);
  if (variant === 'umask') {
    const umask =
      rng() < 0.6
        ? pick(['022', '002', '027', '077', '007', '037'], rng)
        : `0${randomInt(0, 7, rng)}${randomInt(0, 7, rng)}`;
    const type = rng() < 0.5 ? 'file' : 'dir';
    const base = type === 'file' ? '666' : '777';
    const result = applyUmask(umask, type);
    return {
      generatorId: 'chmod',
      variant,
      seed,
      prompt: `Con \`umask ${umask}\`, ¿qué permisos tendrá un **${type === 'file' ? 'fichero regular' : 'directorio'}** recién creado (el programa solicita ${base})?`,
      fields: [
        { key: 'oct', label: 'Permisos en octal', expected: result, kind: 'oct' },
        {
          key: 'sym',
          label: 'Permisos en simbólico (9 caracteres)',
          expected: octToSym(result),
          kind: 'perm',
          placeholder: 'rwxr-xr-x',
        },
      ],
      solution: [
        `1. Permisos de partida: ${base} para ${type === 'file' ? 'ficheros (sin ejecución)' : 'directorios'}.`,
        `2. La umask **quita** los bits que tiene a 1: ${base} AND NOT ${umask}.`,
        `3. Cifra a cifra: ${[0, 1, 2].map((i) => `${base[i]} sin ${umask[i]} = ${result[i]}`).join(', ')}.`,
        `4. Resultado: **${result}** = \`${octToSym(result)}\`.`,
        '',
        'Ojo: no es una resta. Con `umask 033` un fichero queda en 644 (6 sin 3 = 4), no en 633.',
      ].join('\n'),
    };
  }
  const oct = randomPerm(rng);
  const sym = octToSym(oct);
  if (variant === 'oct-to-sym')
    return {
      generatorId: 'chmod',
      variant,
      seed,
      prompt: `¿Qué permisos deja \`chmod ${oct} fichero\` en notación simbólica?`,
      fields: [
        {
          key: 'sym',
          label: 'Permisos (9 caracteres)',
          expected: sym,
          kind: 'perm',
          placeholder: 'rwxr-xr-x',
        },
      ],
      solution: `${table(oct)}\n\nResultado: **\`${sym}\`**.`,
    };
  return {
    generatorId: 'chmod',
    variant: 'sym-to-oct',
    seed,
    prompt: `Un fichero tiene los permisos **\`-${sym}\`**. ¿Qué número octal usarías con \`chmod\` para dejarlos así?`,
    fields: [{ key: 'oct', label: 'Permisos en octal', expected: oct, kind: 'oct' }],
    solution: `${table(oct)}\n\nResultado: **${oct}**.`,
  };
}

export const chmodGenerator: Generator = {
  id: 'chmod',
  name: 'Permisos Unix',
  description: 'Notación simbólica a octal y al revés, y efecto de umask.',
  moduleId: 'si',
  topicId: 'linux-windows',
  variants: [
    { id: 'sym-to-oct', label: 'Simbólico a octal' },
    { id: 'oct-to-sym', label: 'Octal a simbólico' },
    { id: 'umask', label: 'Efecto de umask' },
  ],
  generate,
};
