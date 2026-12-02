import { test, expect } from './fixtures';

const PAGES = [
  ['Práctica', 'Práctica por tema'],
  ['Simulacro', 'Simulacro'],
  ['Falladas', 'Preguntas falladas'],
  ['Repaso', 'Repaso espaciado'],
  ['Apuntes', 'Apuntes'],
  ['Ejercicios', 'Ejercicios'],
  ['Código', 'Práctica de código'],
  ['Psicotécnico', 'Psicotécnico'],
  ['Plan semanal', 'Plan semanal'],
  ['Estadísticas', 'Estadísticas'],
  ['Temario', 'Temario'],
  ['Revisión', 'Revisión de preguntas'],
  ['Datos', 'Datos'],
  ['Ajustes', 'Ajustes'],
] as const;

test('todas las secciones abren desde el menú lateral y marcan la sección activa', async ({
  page,
}) => {
  await page.goto('#/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Principal' });
  for (const [link, heading] of PAGES) {
    await nav.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: link, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  }
});

test('la portada enlaza con las tareas de hoy y los accesos', async ({ page }) => {
  await page.goto('#/');
  await expect(page.getByRole('heading', { name: 'Para hoy' })).toBeVisible();
  await page.getByRole('link', { name: /^Simulacro Examen completo/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Simulacro' })).toBeVisible();
});

test('funciona sin conexión después de la primera visita', async ({ page, context }) => {
  await page.goto('#/');
  await page.waitForFunction(() => navigator.serviceWorker?.ready.then(() => true));
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('#/codigo/sql/tienda-06');
  await page
    .getByRole('textbox', { name: 'Consulta SQL' })
    .fill('SELECT nombre, precio FROM productos WHERE stock = 0 OR precio > 250');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('Correcto: el resultado coincide con el esperado.')).toBeVisible();
});

test('sin Supabase, la página de apuntes explica que hace falta configurarlo', async ({ page }) => {
  await page.goto('#/apuntes');
  await expect(page.getByRole('heading', { level: 1, name: 'Apuntes' })).toBeVisible();
  await expect(page.getByText(/Los apuntes se guardan en Supabase/)).toBeVisible();
});
