export interface ModuleSupply {
  moduleId: string;
  weight: number;
  /** Questions available for this module. */
  available: number;
}

/**
 * Splits `total` questions among modules proportionally to their weights
 * (largest remainder method), capped by availability. Questions that a module
 * cannot supply are redistributed among the others.
 */
export function distributeQuestions(
  modules: readonly ModuleSupply[],
  total: number,
): Map<string, number> {
  const result = new Map<string, number>(modules.map((m) => [m.moduleId, 0]));
  let remaining = Math.min(
    total,
    modules.reduce((s, m) => s + (m.weight > 0 ? m.available : 0), 0),
  );
  let active = modules.filter((m) => m.weight > 0 && m.available > 0);

  while (remaining > 0 && active.length > 0) {
    const weightSum = active.reduce((s, m) => s + m.weight, 0);
    const shares = active.map((m) => {
      const exact = (remaining * m.weight) / weightSum;
      return { m, base: Math.floor(exact), frac: exact - Math.floor(exact) };
    });
    let leftover = remaining - shares.reduce((s, x) => s + x.base, 0);
    shares
      .slice()
      .sort((a, b) => b.frac - a.frac || b.m.weight - a.m.weight)
      .forEach((x) => {
        if (leftover > 0) {
          x.base++;
          leftover--;
        }
      });
    let assigned = 0;
    for (const { m, base } of shares) {
      const current = result.get(m.moduleId)!;
      const add = Math.min(base, m.available - current);
      result.set(m.moduleId, current + add);
      assigned += add;
    }
    remaining -= assigned;
    active = active.filter((m) => result.get(m.moduleId)! < m.available);
    if (assigned === 0) break;
  }
  return result;
}
