import { describe, expect, it } from 'vitest';
import { GENERATORS } from './index';
import { checkField, normalizeAnswer, buildChoices } from './types';
import {
  allocateVlsm,
  intToIp,
  ipToInt,
  prefixForHosts,
  subnetInfo,
  subnettingGenerator,
} from './subnetting';
import { basesGenerator, conversionSteps, toBase } from './bases';
import { fromTwos, toTwos, twosComplementGenerator } from './twosComplement';
import { applyUmask, chmodGenerator, octToSym, symToOct } from './chmod';
import {
  analyze,
  candidateKeys,
  closure,
  generateRelation,
  normalizationGenerator,
  type FD,
} from './normalization';
import { JAVA_TEMPLATES, javaDiv, javaMod, javaOutputGenerator } from './javaOutput';
import { mulberry32 } from '../domain/random';

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 13);

describe('all generators', () => {
  for (const g of GENERATORS) {
    for (const v of g.variants) {
      it(`${g.id}/${v.id} is deterministic and well formed`, () => {
        for (const seed of SEEDS.slice(0, 40)) {
          const a = g.generate(seed, v.id);
          expect(g.generate(seed, v.id)).toEqual(a);
          expect(a.prompt.trim()).not.toBe('');
          expect(a.solution.trim()).not.toBe('');
          expect(Boolean(a.fields?.length) !== Boolean(a.choices)).toBe(true);
          for (const f of a.fields ?? []) {
            expect(
              normalizeAnswer(f.kind, f.expected),
              `${g.id} ${f.key} ${f.expected}`,
            ).not.toBeNull();
            expect(checkField(f, f.expected)).toBe(true);
          }
          if (a.choices) {
            expect(a.choices.options.length).toBeGreaterThanOrEqual(3);
            expect(new Set(a.choices.options).size).toBe(a.choices.options.length);
            expect(a.choices.correct).toBeGreaterThanOrEqual(0);
          }
        }
      });
    }
  }
});

describe('answer normalisation', () => {
  it('accepts equivalent forms', () => {
    expect(
      checkField({ key: 'k', label: '', kind: 'ip', expected: '10.0.0.1' }, ' 10.000.0.01 '),
    ).toBe(true);
    expect(checkField({ key: 'k', label: '', kind: 'hex', expected: '2F' }, '0x002f')).toBe(true);
    expect(checkField({ key: 'k', label: '', kind: 'bin', expected: '101' }, '0b0101')).toBe(true);
    expect(checkField({ key: 'k', label: '', kind: 'oct', expected: '644' }, '0644')).toBe(true);
    expect(
      checkField({ key: 'k', label: '', kind: 'perm', expected: 'rw-r--r--' }, '-rw-r--r--'),
    ).toBe(true);
    expect(checkField({ key: 'k', label: '', kind: 'int', expected: '1024' }, '1.024')).toBe(true);
  });
  it('is strict where width matters and rejects invalid input', () => {
    expect(checkField({ key: 'k', label: '', kind: 'bits', expected: '00001111' }, '1111')).toBe(
      false,
    );
    expect(
      checkField({ key: 'k', label: '', kind: 'bits', expected: '00001111' }, '0000 1111'),
    ).toBe(true);
    expect(normalizeAnswer('ip', '256.1.1.1')).toBeNull();
    expect(normalizeAnswer('oct', '648')).toBeNull();
  });
  it('buildChoices keeps the correct option and removes duplicates', () => {
    const c = buildChoices('a', ['b', 'a', 'b', 'c'], ['z'], mulberry32(1));
    expect(c.options.sort()).toEqual(['a', 'b', 'c', 'z']);
    const d = buildChoices('a', ['b', 'a', 'b', 'c'], ['z'], mulberry32(1));
    expect(d.options[d.correct]).toBe('a');
  });
});

describe('subnetting', () => {
  it('computes known examples', () => {
    const i = subnetInfo(ipToInt('192.168.10.77'), 27);
    expect([i.network, i.broadcast, i.first, i.last].map(intToIp)).toEqual([
      '192.168.10.64',
      '192.168.10.95',
      '192.168.10.65',
      '192.168.10.94',
    ]);
    expect(i.hosts).toBe(30);
    expect(intToIp(subnetInfo(ipToInt('172.20.130.5'), 18).network)).toBe('172.20.128.0');
    expect(prefixForHosts(62)).toBe(26);
    expect(prefixForHosts(63)).toBe(25);
  });

  it('generated answers are consistent with the address', () => {
    for (const seed of SEEDS) {
      const ex = subnettingGenerator.generate(seed, 'basic');
      const [ip, prefix] = /\*\*(.+)\/(\d+)\*\*/.exec(ex.prompt)!.slice(1);
      const f = Object.fromEntries(ex.fields!.map((x) => [x.key, x.expected]));
      const mask = ipToInt(f.mask!);
      expect((ipToInt(ip!) & mask) >>> 0).toBe(ipToInt(f.network!));
      expect(ipToInt(f.broadcast!) - ipToInt(f.network!) + 1).toBe(2 ** (32 - Number(prefix)));
      expect(Number(f.hosts)).toBe(2 ** (32 - Number(prefix)) - 2);
    }
  });

  it('VLSM allocates aligned, non-overlapping subnets inside the base network', () => {
    const alloc = allocateVlsm(ipToInt('192.168.1.0'), 24, [10, 50, 25, 2])!;
    expect(alloc.map((a) => [intToIp(a.network), a.prefix])).toEqual([
      ['192.168.1.0', 26],
      ['192.168.1.64', 27],
      ['192.168.1.96', 28],
      ['192.168.1.112', 30],
    ]);
    expect(allocateVlsm(ipToInt('192.168.1.0'), 24, [200, 100])).toBeNull();
    for (const seed of SEEDS) {
      const ex = subnettingGenerator.generate(seed, 'vlsm');
      const nets = ex
        .fields!.filter((f) => f.key.startsWith('net'))
        .map((f) => ipToInt(f.expected));
      const pres = ex.fields!.filter((f) => f.key.startsWith('pre')).map((f) => Number(f.expected));
      nets.forEach((n, i) => {
        const size = 2 ** (32 - pres[i]!);
        expect(n % size).toBe(0);
        if (i > 0) expect(n).toBeGreaterThanOrEqual(nets[i - 1]! + 2 ** (32 - pres[i - 1]!));
      });
    }
  });
});

describe('bases', () => {
  it('converts correctly in every direction', () => {
    for (const seed of SEEDS) {
      const ex = basesGenerator.generate(seed, 'hard');
      const m = /\*\*([0-9A-F]+)\*\* en .+\(base (\d+)\) a .+\(base (\d+)\)/.exec(ex.prompt)!;
      const value = parseInt(m[1]!, Number(m[2]));
      expect(parseInt(ex.fields![0]!.expected, Number(m[3]))).toBe(value);
    }
  });
  it('explains each kind of conversion', () => {
    expect(conversionSteps(214, 2, 16)).toContain('D6');
    expect(conversionSteps(47, 16, 10)).toContain('**47**');
    expect(conversionSteps(10, 10, 2)).toContain('**1010**');
    expect(conversionSteps(255, 8, 16)).toContain('**FF**');
    expect(toBase(255, 16)).toBe('FF');
  });
});

describe('two’s complement', () => {
  it('round-trips every value for several widths', () => {
    for (const bits of [4, 8, 12]) {
      for (let v = -(2 ** (bits - 1)); v < 2 ** (bits - 1); v++) {
        const p = toTwos(v, bits);
        expect(p).toHaveLength(bits);
        expect(fromTwos(p)).toBe(v);
      }
    }
    expect(toTwos(-5, 8)).toBe('11111011');
    expect(fromTwos('10000000')).toBe(-128);
  });
  it('generates consistent exercises', () => {
    for (const seed of SEEDS) {
      const ex = twosComplementGenerator.generate(seed, 'to-binary');
      const value = Number(/\*\*(-?\d+)\*\*/.exec(ex.prompt)![1]);
      expect(fromTwos(ex.fields![0]!.expected)).toBe(value);
    }
  });
});

describe('chmod', () => {
  it('converts between notations', () => {
    expect(octToSym('754')).toBe('rwxr-xr--');
    expect(symToOct('rw-r-----')).toBe('640');
    for (let i = 0; i < 512; i++) {
      const oct = i.toString(8).padStart(3, '0');
      expect(symToOct(octToSym(oct))).toBe(oct);
    }
  });
  it('applies umask as a bit mask, not a subtraction', () => {
    expect(applyUmask('022', 'file')).toBe('644');
    expect(applyUmask('022', 'dir')).toBe('755');
    expect(applyUmask('033', 'file')).toBe('644');
    expect(applyUmask('077', 'dir')).toBe('700');
    expect(applyUmask('007', 'file')).toBe('660');
  });
  it('generated umask answers match', () => {
    for (const seed of SEEDS) {
      const ex = chmodGenerator.generate(seed, 'umask');
      const [oct, sym] = ex.fields!;
      expect(octToSym(oct!.expected)).toBe(sym!.expected);
    }
  });
});

describe('normalization', () => {
  const fd = (lhs: string, rhs: string): FD => ({ lhs: lhs.split(''), rhs });

  it('computes closures and candidate keys', () => {
    const fds = [fd('A', 'B'), fd('B', 'C')];
    expect([...closure(['A'], fds)].sort()).toEqual(['A', 'B', 'C']);
    expect(candidateKeys(['A', 'B', 'C'], fds)).toEqual([['A']]);
    expect(candidateKeys(['A', 'B', 'C'], [fd('AB', 'C'), fd('C', 'A')])).toEqual([
      ['A', 'B'],
      ['B', 'C'],
    ]);
  });

  it('classifies textbook examples', () => {
    // A -> B -> C: transitive dependency
    expect(analyze(['A', 'B', 'C'], [fd('A', 'B'), fd('B', 'C')]).form).toBe('2FN');
    // key AB, A -> C: partial dependency
    expect(analyze(['A', 'B', 'C'], [fd('AB', 'C'), fd('A', 'C')]).form).toBe('1FN');
    // key AB; C -> B with B prime: 3NF but not BCNF
    expect(analyze(['A', 'B', 'C'], [fd('AB', 'C'), fd('C', 'B')]).form).toBe('3FN');
    // every determinant is a key
    expect(analyze(['A', 'B', 'C'], [fd('A', 'B'), fd('A', 'C')]).form).toBe('FNBC');
  });

  it('generates relations for every target normal form', () => {
    const rng = mulberry32(99);
    for (const target of ['1FN', '2FN', '3FN', 'FNBC'] as const) {
      const r = generateRelation(rng, target);
      expect(analyze(r.attrs, r.fds).form).toBe(target);
    }
  });

  it('the marked choice is the analysed form', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const ex = normalizationGenerator.generate(seed, 'find-keys');
      expect(ex.solution).toContain(
        `Forma normal más alta: **${ex.choices!.options[ex.choices!.correct]}**`,
      );
    }
  });
});

describe('java output', () => {
  it('uses Java semantics for integer division and remainder', () => {
    expect([javaDiv(-7, 2), javaMod(-7, 2)]).toEqual([-3, -1]);
    expect([javaDiv(7, -2), javaMod(7, -2)]).toEqual([-3, 1]);
  });

  it('every template includes the right output among the options', () => {
    for (const key of Object.keys(JAVA_TEMPLATES)) {
      for (const seed of SEEDS.slice(0, 30)) {
        const ex = javaOutputGenerator.generate(seed, key);
        const correct = ex.choices!.options[ex.choices!.correct]!;
        expect(ex.solution).toContain(`**${correct.slice(1, -1)}**`.replace('****', '**'));
      }
    }
  });

  it('known snippets produce the expected output', () => {
    const rng = mulberry32(5);
    const s = JAVA_TEMPLATES['pass-by-value']!.make(rng);
    expect(s.output).toMatch(/^\d+ \d+ abx ab$/);
    const p = JAVA_TEMPLATES['static-counter']!.make(mulberry32(3));
    const [first, last, total] = p.output.split(' ').map(Number);
    expect(last).toBe(total);
    expect(first).toBeLessThan(last!);
  });
});
