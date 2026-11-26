import { randomInt, type Rng } from '../domain/random';
import { buildChoices, pick, rngFor, type Exercise, type Generator } from './types';

export interface JavaSnippet {
  template: string;
  code: string;
  output: string;
  distractors: string[];
  explanation: string;
}

const block = (code: string) => '```java\n' + code.trim() + '\n```';
/** Java int division and remainder truncate toward zero. */
export const javaDiv = (a: number, b: number) => Math.trunc(a / b);
export const javaMod = (a: number, b: number) => a - javaDiv(a, b) * b;

function loopSum(rng: Rng): JavaSnippet {
  const a = randomInt(0, 3, rng);
  const b = randomInt(6, 12, rng);
  const step = pick([1, 2, 3], rng);
  const inclusive = rng() < 0.5;
  const sum = (incl: boolean) => {
    let s = 0;
    for (let i = a; incl ? i <= b : i < b; i += step) s += i;
    return s;
  };
  const count = (incl: boolean) => {
    let c = 0;
    for (let i = a; incl ? i <= b : i < b; i += step) c++;
    return c;
  };
  const visited: number[] = [];
  for (let i = a; inclusive ? i <= b : i < b; i += step) visited.push(i);
  return {
    template: 'loop-sum',
    code: `
int s = 0;
for (int i = ${a}; i ${inclusive ? '<=' : '<'} ${b}; i += ${step}) {
    s += i;
}
System.out.println(s);`,
    output: String(sum(inclusive)),
    distractors: [String(sum(!inclusive)), String(count(inclusive)), String(sum(inclusive) + step)],
    explanation: `\`i\` toma los valores ${visited.join(', ')} (la condición es \`i ${inclusive ? '<=' : '<'} ${b}\`). Su suma es **${sum(inclusive)}**.`,
  };
}

function divMod(rng: Rng): JavaSnippet {
  let x = randomInt(-20, 20, rng);
  if (Math.abs(x) < 3) x = -7;
  const y = randomInt(2, 6, rng) * (rng() < 0.25 ? -1 : 1);
  const q = javaDiv(x, y);
  const r = javaMod(x, y);
  const floorQ = Math.floor(x / y);
  const floorR = x - floorQ * y;
  return {
    template: 'div-mod',
    code: `
int x = ${x};
int y = ${y};
System.out.println(x / y + " " + x % y);`,
    output: `${q} ${r}`,
    distractors: [`${floorQ} ${floorR}`, `${x / y} ${r}`, `${q} ${Math.abs(r)}`, `${q + 1} ${r}`],
    explanation:
      `Con enteros, \`/\` trunca hacia cero: ${x} / ${y} = ${q}. El resto \`%\` tiene el signo del dividendo: ${x} − (${q})·(${y}) = ${r}. ` +
      `El \`+\` con \`" "\` concatena: **${q} ${r}**. (Otros lenguajes, como Python, redondean hacia abajo y darían ${floorQ} y ${floorR}).`,
  };
}

function increments(rng: Rng): JavaSnippet {
  const a = randomInt(2, 9, rng);
  const variant = randomInt(0, 2, rng);
  const cases = [
    {
      expr: 'i++ + ++i',
      i: a + 2,
      j: 2 * a + 2,
      steps: `\`i++\` devuelve ${a} y deja i = ${a + 1}; \`++i\` deja i = ${a + 2} y devuelve ${a + 2}. j = ${a} + ${a + 2} = ${2 * a + 2}.`,
      d: [`${a} ${2 * a}`, `${a + 2} ${2 * a + 3}`, `${a + 1} ${2 * a + 2}`],
    },
    {
      expr: 'i-- - --i',
      i: a - 2,
      j: 2,
      steps: `\`i--\` devuelve ${a} y deja i = ${a - 1}; \`--i\` deja i = ${a - 2} y devuelve ${a - 2}. j = ${a} − ${a - 2} = 2.`,
      d: [`${a} 0`, `${a - 2} 0`, `${a - 1} 1`],
    },
    {
      expr: 'i++ * 2 + i',
      i: a + 1,
      j: 3 * a + 1,
      steps: `\`i++\` devuelve ${a} y deja i = ${a + 1}; después se lee i = ${a + 1}. j = ${a}·2 + ${a + 1} = ${3 * a + 1}.`,
      d: [`${a + 1} ${3 * a}`, `${a} ${3 * a + 1}`, `${a + 1} ${3 * a + 3}`],
    },
  ];
  const c = cases[variant]!;
  return {
    template: 'increments',
    code: `
int i = ${a};
int j = ${c.expr};
System.out.println(i + " " + j);`,
    output: `${c.i} ${c.j}`,
    distractors: c.d,
    explanation: `Las expresiones se evalúan de izquierda a derecha. ${c.steps} Se imprime **${c.i} ${c.j}**.`,
  };
}

function polymorphism(rng: Rng): JavaSnippet {
  const x = randomInt(2, 9, rng);
  const k = randomInt(2, 5, rng);
  const y = x + randomInt(1, 9, rng);
  const variant = randomInt(0, 2, rng);
  const all = (n2: number) => [`A${x}`, `B${x}`, `A${n2}`, `B${n2}`];
  if (variant === 0) {
    return {
      template: 'polymorphism',
      code: `
class A {
    int v = ${x};
    String name() { return "A"; }
    int get() { return v; }
    void show() { System.out.print(name() + get()); }
}
class B extends A {
    @Override String name() { return "B"; }
    @Override int get() { return v * ${k}; }
}

A o = new B();
o.show();`,
      output: `B${x * k}`,
      distractors: all(x * k),
      explanation: `\`show()\` se hereda de A, pero dentro llama a \`name()\` y \`get()\`, que se resuelven por ligadura dinámica con el tipo real del objeto (B): "B" y ${x}·${k} = ${x * k}. Resultado: **B${x * k}**.`,
    };
  }
  if (variant === 1) {
    return {
      template: 'polymorphism',
      code: `
class A {
    int v = ${x};
    static String name() { return "A"; }
    int get() { return v; }
    void show() { System.out.print(name() + get()); }
}
class B extends A {
    static String name() { return "B"; }
    @Override int get() { return v * ${k}; }
}

A o = new B();
o.show();`,
      output: `A${x * k}`,
      distractors: all(x * k),
      explanation: `Los métodos \`static\` no se sobrescriben, se ocultan: la llamada a \`name()\` dentro de A se resuelve en compilación a \`A.name()\`. En cambio, \`get()\` es de instancia y usa la versión de B: ${x}·${k} = ${x * k}. Resultado: **A${x * k}**.`,
    };
  }
  return {
    template: 'polymorphism',
    code: `
class A {
    int v = ${x};
    String name() { return "A"; }
    void show() { System.out.print(name() + v); }
}
class B extends A {
    int v = ${y};
    @Override String name() { return "B"; }
}

A o = new B();
o.show();`,
    output: `B${x}`,
    distractors: all(y),
    explanation: `Los atributos no son polimórficos: B declara otro \`v\` que oculta al de A, pero \`show()\` está en A y lee el \`v\` de A (${x}). \`name()\` sí se sobrescribe y devuelve "B". Resultado: **B${x}**.`,
  };
}

function passByValue(rng: Rng): JavaSnippet {
  const n = randomInt(1, 9, rng);
  const m = randomInt(1, 9, rng);
  const d = randomInt(2, 9, rng);
  return {
    template: 'pass-by-value',
    code: `
static void cambiar(int n, int[] arr, StringBuilder sb, String s) {
    n += ${d};
    arr[0] += ${d};
    sb.append("x");
    s += "x";
}

int n = ${n};
int[] arr = {${m}};
StringBuilder sb = new StringBuilder("ab");
String s = "ab";
cambiar(n, arr, sb, s);
System.out.println(n + " " + arr[0] + " " + sb + " " + s);`,
    output: `${n} ${m + d} abx ab`,
    distractors: [
      `${n + d} ${m + d} abx abx`,
      `${n} ${m} ab ab`,
      `${n} ${m + d} abx abx`,
      `${n + d} ${m + d} abx ab`,
    ],
    explanation:
      'Java pasa todo por valor. `n` es una copia: el original no cambia. `arr` y `sb` son copias de la referencia: modificar el objeto al que apuntan sí se ve fuera. ' +
      `\`s += "x"\` crea un String nuevo y solo cambia la copia local (los String son inmutables). Resultado: **${n} ${m + d} abx ab**.`,
  };
}

function exceptions(rng: Rng): JavaSnippet {
  const limit = randomInt(3, 7, rng);
  const xs = [randomInt(0, 10, rng), randomInt(0, 10, rng)];
  const catchesIt = rng() < 0.5;
  const simulate = (opts: {
    catches: boolean;
    finallyOnThrow: boolean;
    afterOnPropagate: boolean;
  }) => {
    let out = '';
    for (const x of xs) {
      out += 'T';
      if (x > limit) {
        if (opts.catches) {
          out += 'CFE';
        } else {
          out += opts.finallyOnThrow ? 'F' : '';
          if (opts.afterOnPropagate) out += 'E';
          out += 'M';
          break;
        }
      } else out += 'UFE';
    }
    return out;
  };
  const output = simulate({ catches: catchesIt, finallyOnThrow: true, afterOnPropagate: false });
  const caught = catchesIt ? 'IllegalArgumentException' : 'ArithmeticException';
  return {
    template: 'exceptions',
    code: `
static void f(int x) {
    try {
        System.out.print("T");
        if (x > ${limit}) throw new IllegalArgumentException();
        System.out.print("U");
    } catch (${caught} e) {
        System.out.print("C");
    } finally {
        System.out.print("F");
    }
    System.out.print("E");
}

try {
    f(${xs[0]});
    f(${xs[1]});
} catch (RuntimeException e) {
    System.out.print("M");
}`,
    output,
    distractors: [
      simulate({ catches: !catchesIt, finallyOnThrow: true, afterOnPropagate: false }),
      simulate({ catches: false, finallyOnThrow: false, afterOnPropagate: false }),
      simulate({ catches: false, finallyOnThrow: true, afterOnPropagate: true }),
      xs.map((x) => (x > limit ? 'TCF' : 'TUF')).join(''),
    ],
    explanation: [
      `- Si x ≤ ${limit}: se imprime T y U, después el \`finally\` (F) y la línea final (E).`,
      catchesIt
        ? `- Si x > ${limit}: la excepción la captura el \`catch\` de \`f\` (C), se ejecuta el \`finally\` (F) y el método continúa (E).`
        : `- Si x > ${limit}: el \`catch\` de \`f\` es de \`ArithmeticException\` y no captura la \`IllegalArgumentException\`. Se ejecuta el \`finally\` (F), la excepción sale de \`f\` sin imprimir E, la captura el \`catch\` externo (M) y la segunda llamada ya no se ejecuta.`,
      `\nCon f(${xs[0]}) y f(${xs[1]}) se imprime **${output}**.`,
    ].join('\n'),
  };
}

function staticCounter(rng: Rng): JavaSnippet {
  const start = rng() < 0.5 ? 0 : randomInt(1, 9, rng);
  const k = randomInt(2, 4, rng);
  const names = Array.from({ length: k }, (_, i) => `t${i + 1}`);
  return {
    template: 'static-counter',
    code: `
class Ticket {
    static int total = ${start};
    int id;
    Ticket() {
        total++;
        id = total;
    }
}

${names.map((n) => `Ticket ${n} = new Ticket();`).join('\n')}
System.out.println(t1.id + " " + ${names[k - 1]}.id + " " + Ticket.total);`,
    output: `${start + 1} ${start + k} ${start + k}`,
    distractors: [
      `${start + k} ${start + k} ${start + k}`,
      `${start + 1} ${start + 1} ${start + 1}`,
      `${start + 1} ${start + k} ${start + 1}`,
      `1 ${k} ${k}`,
    ],
    explanation: `\`total\` es \`static\`: lo comparten todos los objetos y empieza en ${start}. Cada constructor lo incrementa y copia su valor en el \`id\` del objeto, que es de instancia. t1 recibe ${start + 1}, ${names[k - 1]} recibe ${start + k}, y al final \`total\` vale ${start + k}. Resultado: **${start + 1} ${start + k} ${start + k}**.`,
  };
}

function concat(rng: Rng): JavaSnippet {
  const x = randomInt(1, 9, rng);
  const y = randomInt(1, 9, rng);
  const variant = randomInt(0, 2, rng);
  const cases = [
    {
      expr: 'x + y + " = " + x + y',
      out: `${x + y} = ${x}${y}`,
      why: `Se evalúa de izquierda a derecha: \`x + y\` son dos int y se suman (${x + y}); al llegar a \`" = "\` la expresión pasa a ser String, y \`x\` e \`y\` se concatenan como texto.`,
      d: [`${x}${y} = ${x}${y}`, `${x + y} = ${x + y}`, `${x}${y} = ${x + y}`],
    },
    {
      expr: '"" + x + y + " = " + (x + y)',
      out: `${x}${y} = ${x + y}`,
      why: 'La cadena vacía inicial convierte todo en concatenación de texto; el paréntesis fuerza a sumar primero `x + y` como enteros.',
      d: [`${x + y} = ${x + y}`, `${x}${y} = ${x}${y}`, `${x + y} = ${x}${y}`],
    },
    {
      expr: 'x + y + "" + x * y',
      out: `${x + y}${x * y}`,
      why: `\`x + y\` se suma (${x + y}) antes de encontrar el String; \`x * y\` tiene más precedencia que \`+\` y se calcula (${x * y}) antes de concatenar.`,
      d: [`${x}${y}${x * y}`, `${x + y + x * y}`, `${x}${y}${x}${y}`],
    },
  ];
  const c = cases[variant]!;
  return {
    template: 'concat',
    code: `
int x = ${x};
int y = ${y};
System.out.println(${c.expr});`,
    output: c.out,
    distractors: c.d,
    explanation: `${c.why} Resultado: **${c.out}**.`,
  };
}

function switchFall(rng: Rng): JavaSnippet {
  const letters = ['A', 'B', 'C', 'D'];
  const breaks = letters.map(() => rng() < 0.4);
  const n = randomInt(1, 5, rng);
  const run = (start: number, ignoreBreaks: boolean) => {
    let out = '';
    for (let i = start; i < 5; i++) {
      out += i < 4 ? letters[i] : 'X';
      if (i < 4 && breaks[i] && !ignoreBreaks) break;
    }
    return out;
  };
  const start = n <= 4 ? n - 1 : 4;
  const output = run(start, false);
  const cases = letters
    .map((l, i) => `    case ${i + 1}: System.out.print("${l}");${breaks[i] ? ' break;' : ''}`)
    .join('\n');
  return {
    template: 'switch',
    code: `
int n = ${n};
switch (n) {
${cases}
    default: System.out.print("X");
}`,
    output,
    distractors: [
      n <= 4 ? letters[n - 1]! : 'X',
      run(start, true),
      n <= 4 ? `${letters[n - 1]}X` : '(nada)',
      output.slice(0, -1) || 'X',
    ],
    explanation:
      n <= 4
        ? `Se entra por \`case ${n}\` y, como no hay \`break\` en todos los casos, la ejecución continúa por los siguientes hasta el primer \`break\` o el final del \`switch\`. Se imprime **${output}**.`
        : `Ningún \`case\` coincide con ${n}, así que se ejecuta \`default\`: **X**.`,
  };
}

function doWhile(rng: Rng): JavaSnippet {
  const k = randomInt(0, 15, rng);
  const d = randomInt(2, 4, rng);
  const limit = randomInt(0, 8, rng);
  const isDo = rng() < 0.6;
  let c = 0;
  let kk = k;
  if (isDo) {
    do {
      c++;
      kk -= d;
    } while (kk > limit);
  } else {
    while (kk > limit) {
      c++;
      kk -= d;
    }
  }
  // the other loop type, as distractor
  let c2 = 0;
  let k2 = k;
  if (!isDo) {
    do {
      c2++;
      k2 -= d;
    } while (k2 > limit);
  } else {
    while (k2 > limit) {
      c2++;
      k2 -= d;
    }
  }
  const loop = isDo
    ? `do {\n    c++;\n    k -= ${d};\n} while (k > ${limit});`
    : `while (k > ${limit}) {\n    c++;\n    k -= ${d};\n}`;
  return {
    template: 'do-while',
    code: `
int k = ${k};
int c = 0;
${loop}
System.out.println(c + " " + k);`,
    output: `${c} ${kk}`,
    distractors: [
      `${c2} ${k2}`,
      `${c + 1} ${kk - d}`,
      `${Math.max(0, c - 1)} ${kk + d}`,
      `${c} ${kk + d}`,
    ],
    explanation: isDo
      ? `Un \`do-while\` ejecuta el cuerpo al menos una vez y comprueba la condición al final. k pasa por ${Array.from({ length: c + 1 }, (_, i) => k - i * d).join(', ')}; el bucle se repite ${c} ${c === 1 ? 'vez' : 'veces'}. Resultado: **${c} ${kk}**.`
      : `Un \`while\` comprueba la condición antes de cada vuelta${k > limit ? '' : '; aquí es falsa desde el principio y el cuerpo no se ejecuta'}. k pasa por ${Array.from({ length: c + 1 }, (_, i) => k - i * d).join(', ')}. Resultado: **${c} ${kk}**.`,
  };
}

export const JAVA_TEMPLATES: Record<string, { label: string; make: (rng: Rng) => JavaSnippet }> = {
  'loop-sum': { label: 'Bucles for', make: loopSum },
  'do-while': { label: 'while y do-while', make: doWhile },
  'div-mod': { label: 'División entera y resto', make: divMod },
  increments: { label: 'Incrementos ++ y --', make: increments },
  concat: { label: 'Concatenación de cadenas', make: concat },
  switch: { label: 'switch sin break', make: switchFall },
  polymorphism: { label: 'Herencia y polimorfismo', make: polymorphism },
  'pass-by-value': { label: 'Paso por valor y referencias', make: passByValue },
  exceptions: { label: 'Excepciones y finally', make: exceptions },
  'static-counter': { label: 'Miembros static', make: staticCounter },
};

function generate(seed: number, variant: string): Exercise {
  const rng = rngFor(seed);
  const key = variant in JAVA_TEMPLATES ? variant : pick(Object.keys(JAVA_TEMPLATES), rng);
  const snippet = JAVA_TEMPLATES[key]!.make(rng);
  const fmt = (s: string) => '`' + s + '`';
  const choices = buildChoices(
    fmt(snippet.output),
    snippet.distractors.filter((d) => d !== snippet.output).map(fmt),
    ['No compila', 'Lanza una excepción no capturada'],
    rng,
  );
  return {
    generatorId: 'java-output',
    variant,
    seed,
    prompt: `¿Qué imprime este fragmento de Java?\n\n${block(snippet.code)}`,
    choices,
    solution: snippet.explanation,
  };
}

export const javaOutputGenerator: Generator = {
  id: 'java-output',
  name: '¿Qué imprime este código? (Java)',
  description:
    'Bucles, operadores, herencia, paso por valor, excepciones y static con valores aleatorios.',
  moduleId: 'prog',
  topicId: 'fundamentos',
  variants: [
    { id: 'random', label: 'Cualquier plantilla' },
    ...Object.entries(JAVA_TEMPLATES).map(([id, t]) => ({ id, label: t.label })),
  ],
  generate,
};
