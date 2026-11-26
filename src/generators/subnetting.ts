import type { Rng } from '../domain/random';
import { randomInt } from '../domain/random';
import { mdTable, pick, rngFor, type Exercise, type Generator } from './types';

export const ipToInt = (ip: string) =>
  ip.split('.').reduce((acc, o) => ((acc << 8) | Number(o)) >>> 0, 0);
export const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export const prefixToMask = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);
export const hostsFor = (p: number) => (p >= 31 ? 0 : 2 ** (32 - p) - 2);
const toBin8 = (n: number) => n.toString(2).padStart(8, '0');

export interface SubnetInfo {
  network: number;
  broadcast: number;
  mask: number;
  first: number;
  last: number;
  hosts: number;
}

export function subnetInfo(ip: number, prefix: number): SubnetInfo {
  const mask = prefixToMask(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  return {
    network,
    broadcast,
    mask,
    first: network + 1,
    last: broadcast - 1,
    hosts: hostsFor(prefix),
  };
}

/** Smallest prefix whose subnet holds at least `hosts` usable addresses. */
export function prefixForHosts(hosts: number): number {
  for (let p = 30; p >= 1; p--) if (hostsFor(p) >= hosts) return p;
  return 1;
}

function randomPrivateIp(rng: Rng): number {
  const kind = pick(['10', '172', '192'] as const, rng);
  const o = () => randomInt(0, 255, rng);
  if (kind === '10') return ipToInt(`10.${o()}.${o()}.${o()}`);
  if (kind === '172') return ipToInt(`172.${randomInt(16, 31, rng)}.${o()}.${o()}`);
  return ipToInt(`192.168.${o()}.${o()}`);
}

function basic(seed: number, rng: Rng): Exercise {
  const prefix = randomInt(17, 30, rng);
  const ip = randomPrivateIp(rng);
  const info = subnetInfo(ip, prefix);
  const hostBits = 32 - prefix;
  const octet = Math.floor(prefix / 8); // index of the "interesting" octet
  const maskOctet = (info.mask >>> (24 - octet * 8)) & 255;
  const block = 256 - maskOctet;
  const ipOctets = intToIp(ip).split('.').map(Number);
  const value = ipOctets[octet]!;

  const steps = [
    `1. El prefijo /${prefix} deja **${hostBits} bits para hosts**. Máscara: ${'1'.repeat(prefix)}${'0'.repeat(hostBits)} = **${intToIp(info.mask)}**.`,
    prefix % 8 === 0
      ? `2. El prefijo cae justo en el límite de un octeto, así que la red se obtiene poniendo a 0 los octetos de host.`
      : `2. El octeto interesante es el ${octet + 1}.º (máscara ${maskOctet} = \`${toBin8(maskOctet)}\`). Tamaño de bloque: 256 − ${maskOctet} = **${block}**. ` +
        `El valor ${value} cae en el bloque que empieza en ${Math.floor(value / block) * block} (${value} ÷ ${block} = ${Math.floor(value / block)}, × ${block}).`,
    `3. **Red** (bits de host a 0): ${intToIp(info.network)}.`,
    `4. **Broadcast** (bits de host a 1): ${intToIp(info.broadcast)}.`,
    `5. **Primer host** = red + 1 = ${intToIp(info.first)}; **último host** = broadcast − 1 = ${intToIp(info.last)}.`,
    `6. **Hosts utilizables** = 2^${hostBits} − 2 = ${info.hosts}.`,
  ];
  return {
    generatorId: 'subnetting',
    variant: 'basic',
    seed,
    prompt: `Para la dirección **${intToIp(ip)}/${prefix}**, calcula:`,
    fields: [
      {
        key: 'mask',
        label: 'Máscara (decimal con puntos)',
        expected: intToIp(info.mask),
        kind: 'ip',
      },
      { key: 'network', label: 'Dirección de red', expected: intToIp(info.network), kind: 'ip' },
      {
        key: 'broadcast',
        label: 'Dirección de broadcast',
        expected: intToIp(info.broadcast),
        kind: 'ip',
      },
      { key: 'first', label: 'Primer host', expected: intToIp(info.first), kind: 'ip' },
      { key: 'last', label: 'Último host', expected: intToIp(info.last), kind: 'ip' },
      {
        key: 'hosts',
        label: 'Número de hosts utilizables',
        expected: String(info.hosts),
        kind: 'int',
      },
    ],
    solution: steps.join('\n'),
  };
}

function hostsToPrefix(seed: number, rng: Rng): Exercise {
  const hosts =
    pick([2, 5, 10, 14, 20, 30, 45, 60, 62, 100, 126, 200, 254, 300, 500, 1000, 2000], rng) +
    (rng() < 0.3 ? randomInt(1, 3, rng) : 0);
  const prefix = prefixForHosts(hosts);
  const hostBits = 32 - prefix;
  return {
    generatorId: 'subnetting',
    variant: 'hosts',
    seed,
    prompt: `Necesitas una subred IPv4 con capacidad para **${hosts} hosts**. ¿Cuál es el prefijo más largo (subred más pequeña) que lo permite, y su máscara?`,
    fields: [
      {
        key: 'prefix',
        label: 'Prefijo (número tras la barra)',
        expected: String(prefix),
        kind: 'int',
      },
      {
        key: 'mask',
        label: 'Máscara (decimal con puntos)',
        expected: intToIp(prefixToMask(prefix)),
        kind: 'ip',
      },
    ],
    solution: [
      `1. Hay que encontrar el menor número de bits de host *h* tal que 2^h − 2 ≥ ${hosts}.`,
      `2. Con h = ${hostBits - 1}: 2^${hostBits - 1} − 2 = ${2 ** (hostBits - 1) - 2}${2 ** (hostBits - 1) - 2 < hosts ? ' (no basta)' : ''}. Con h = ${hostBits}: 2^${hostBits} − 2 = ${hostsFor(prefix)} (basta).`,
      `3. Prefijo = 32 − ${hostBits} = **/${prefix}**, máscara **${intToIp(prefixToMask(prefix))}**.`,
    ].join('\n'),
  };
}

export interface VlsmAllocation {
  hosts: number;
  prefix: number;
  network: number;
}

/** Allocates subnets largest first, contiguously from the base network. Null if they do not fit. */
export function allocateVlsm(
  base: number,
  basePrefix: number,
  requirements: number[],
): VlsmAllocation[] | null {
  const sorted = requirements.slice().sort((a, b) => b - a);
  const end = base + 2 ** (32 - basePrefix);
  let next = base;
  const result: VlsmAllocation[] = [];
  for (const hosts of sorted) {
    const prefix = prefixForHosts(hosts);
    const size = 2 ** (32 - prefix);
    if (next % size !== 0) next = Math.ceil(next / size) * size; // keep alignment
    if (next + size > end) return null;
    result.push({ hosts, prefix, network: next });
    next += size;
  }
  return result;
}

function vlsm(seed: number, rng: Rng): Exercise {
  let requirements: number[] = [];
  let alloc: VlsmAllocation[] | null = null;
  const base = ipToInt(`192.168.${randomInt(0, 254, rng)}.0`);
  while (!alloc) {
    const n = randomInt(3, 4, rng);
    requirements = Array.from({ length: n }, () =>
      pick([2, 6, 10, 12, 14, 20, 25, 28, 30, 40, 50, 60, 100], rng),
    );
    alloc = allocateVlsm(base, 24, requirements);
  }
  const fields = alloc.flatMap((a, i) => [
    {
      key: `net${i}`,
      label: `Subred ${i + 1} (${a.hosts} hosts): dirección de red`,
      expected: intToIp(a.network),
      kind: 'ip' as const,
    },
    {
      key: `pre${i}`,
      label: `Subred ${i + 1} (${a.hosts} hosts): prefijo`,
      expected: String(a.prefix),
      kind: 'int' as const,
    },
  ]);
  return {
    generatorId: 'subnetting',
    variant: 'vlsm',
    seed,
    prompt:
      `Divide la red **${intToIp(base)}/24** con VLSM para estas subredes: ${requirements.map((r) => `${r} hosts`).join(', ')}. ` +
      'Asígnalas de mayor a menor necesidad, de forma contigua desde la primera dirección y usando en cada una el prefijo más largo posible.',
    fields,
    solution: [
      '1. Ordena las necesidades de mayor a menor y calcula, para cada una, el prefijo mínimo (2^h − 2 ≥ hosts).',
      '2. Asigna cada subred a continuación de la anterior; cada bloque empieza en un múltiplo de su tamaño.',
      '',
      mdTable(
        ['Subred', 'Hosts pedidos', 'Prefijo', 'Tamaño', 'Red', 'Broadcast'],
        alloc.map((a, i) => {
          const size = 2 ** (32 - a.prefix);
          return [
            i + 1,
            a.hosts,
            `/${a.prefix}`,
            size,
            intToIp(a.network),
            intToIp(a.network + size - 1),
          ];
        }),
      ),
    ].join('\n'),
  };
}

export const subnettingGenerator: Generator = {
  id: 'subnetting',
  name: 'Subnetting IPv4',
  description: 'Red, broadcast, rango de hosts, número de hosts, máscara/CIDR y VLSM básico.',
  moduleId: 'si',
  topicId: 'redes',
  variants: [
    { id: 'basic', label: 'Datos de una subred' },
    { id: 'hosts', label: 'Prefijo según número de hosts' },
    { id: 'vlsm', label: 'VLSM básico' },
  ],
  generate(seed, variant) {
    const rng = rngFor(seed);
    if (variant === 'hosts') return hostsToPrefix(seed, rng);
    if (variant === 'vlsm') return vlsm(seed, rng);
    return basic(seed, rng);
  },
};
