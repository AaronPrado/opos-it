import { test, expect } from './fixtures';

const ROUTES = [
  '#/',
  '#/practica',
  '#/simulacro',
  '#/falladas',
  '#/repaso',
  '#/ejercicios',
  '#/ejercicios/subnetting',
  '#/codigo',
  '#/codigo/sql/tienda-04',
  '#/codigo/papel/java-02',
  '#/psicotecnico',
  '#/plan',
  '#/estadisticas',
  '#/temario',
  '#/revision',
  '#/datos',
  '#/ajustes',
];

test('ninguna pantalla desborda a lo ancho en el móvil', async ({ page }) => {
  for (const r of ROUTES) {
    await page.goto(r);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `desbordamiento en ${r}`).toBeLessThanOrEqual(0);
  }
});

test('el menú del móvil navega y se cierra', async ({ page }) => {
  await page.goto('#/');
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Repaso' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Repaso espaciado' })).toBeVisible();
  await expect(page.locator('#mobile-menu')).toHaveCount(0);
});

test('en un test del móvil las acciones quedan fijas abajo', async ({ page }) => {
  await page.goto('#/practica');
  await page.getByRole('button', { name: /^Empezar/ }).click();
  const bar = page.getByRole('button', { name: /^Corregir/ });
  const box = await bar.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.y + box!.height).toBeGreaterThan(viewport.height - 80);
});
