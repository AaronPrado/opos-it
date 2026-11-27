import { test, expect, readStore } from './fixtures';

const SOLUTION =
  'SELECT nombre, apellido, salario FROM empleados WHERE salario > 30000 ORDER BY salario DESC';

test('SQL: error, resultado incorrecto, correcto y orden', async ({ page }) => {
  await page.goto('#/codigo/sql/empresa-01');
  const editor = page.getByRole('textbox', { name: 'Consulta SQL' });
  await editor.fill('SELEC * FROM x');
  await page.getByRole('button', { name: /^Ejecutar/ }).click();
  await expect(page.getByText(/Error: near "SELEC"/)).toBeVisible();

  await editor.fill(
    'SELECT nombre, apellido, salario FROM empleados WHERE salario > 30000 ORDER BY salario',
  );
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText(/el orden no es el pedido/)).toBeVisible();

  await editor.fill(SOLUTION);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('Correcto: el resultado coincide con el esperado.')).toBeVisible();
  await page.goto('#/codigo');
  await expect(page.getByRole('link', { name: /Salarios altos/ })).toContainText('Resuelto');
});

test('SQL: ver la solución antes de resolver no lo marca como resuelto', async ({ page }) => {
  await page.goto('#/codigo/sql/empresa-01');
  await page.getByRole('button', { name: /Ver solución \(no contará/ }).click();
  await page.getByRole('textbox', { name: 'Consulta SQL' }).fill(SOLUTION);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText(/no cuenta como resuelto/)).toBeVisible();
  const attempts = await readStore<{ correct: boolean }>(page, 'exercises');
  expect(attempts.map((a) => a.correct)).toEqual([false]);
});

test('modo papel: borrador recuperado, solución modelo y rúbrica guardada', async ({ page }) => {
  await page.goto('#/codigo/papel/java-05');
  await page.getByRole('button', { name: 'Empezar' }).click();
  const editor = page.getByRole('textbox', { name: 'Tu solución' });
  await editor.click();
  await page.keyboard.type('static <T> List<T> f(List<T> l) {');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.type('return l;');
  await expect(editor).toHaveValue('static <T> List<T> f(List<T> l) {\n    return l;');
  await page.reload();
  await expect(
    page.getByText('Se ha recuperado el borrador que estabas escribiendo.'),
  ).toBeVisible();
  await expect(editor).toHaveValue(/return l;/);

  await page.getByRole('button', { name: 'Terminar y corregir' }).click();
  await expect(page.getByRole('heading', { name: 'Solución modelo' })).toBeVisible();
  const save = page.getByRole('button', { name: 'Guardar puntuación' });
  await expect(save).toBeDisabled();
  for (const r of await page.getByRole('group').all()) await r.getByLabel('Sí').check();
  await save.click();
  await expect(page.getByText('Guardado.')).toBeVisible();
  await expect(page.getByText('Puntuación: 10 / 10')).toBeVisible();
  const attempts = await readStore<{ total: number }>(page, 'paperAttempts');
  expect(attempts.map((a) => a.total)).toEqual([10]);
});
