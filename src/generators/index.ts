import { basesGenerator } from './bases';
import { chmodGenerator } from './chmod';
import { javaOutputGenerator } from './javaOutput';
import { normalizationGenerator } from './normalization';
import { seriesGenerator } from './series';
import { subnettingGenerator } from './subnetting';
import { twosComplementGenerator } from './twosComplement';
import type { Generator } from './types';

export const GENERATORS: Generator[] = [
  subnettingGenerator,
  basesGenerator,
  twosComplementGenerator,
  chmodGenerator,
  normalizationGenerator,
  javaOutputGenerator,
  seriesGenerator,
];

export const generatorsById = new Map(GENERATORS.map((g) => [g.id, g]));
