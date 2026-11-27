import { test, expect, readStore } from './fixtures';

const sym = (oct: string) =>
  [...oct]
    .map((c) => {
      const d = Number(c);
      return `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
    })
    .join('');

test('un ejercicio respondido bien cuenta como correcto', async ({ page }) => {
  await page.goto('#/ejercicios/chmod');
  await page.locator('#variant').selectOption('oct-to-sym');
  const prompt = await page.locator('main .card').first().innerText();
  const oct = /chmod (\d{3})/.exec(prompt)![1]!;
  const comprobar = page.getByRole('button', { name: /^Comprobar/ });
  await expect(comprobar).toBeDisabled();
  await page.locator('#f-sym').fill(sym(oct));
  await comprobar.click();
  await expect(page.getByText('Correcto.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Solución' })).toBeVisible();
  const attempts = await readStore<{ kind: string; correct: boolean }>(page, 'exercises');
  expect(attempts).toEqual([expect.objectContaining({ kind: 'chmod', correct: true })]);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Comprobar/ })).toBeVisible();
});

test('rendirse y ver la solución cuenta como no resuelto', async ({ page }) => {
  await page.goto('#/ejercicios/subnetting');
  await page.getByRole('button', { name: 'Rendirse y ver la solución' }).click();
  await expect(page.getByText(/no cuenta como acierto/)).toBeVisible();
  const attempts = await readStore<{ correct: boolean }>(page, 'exercises');
  expect(attempts.map((a) => a.correct)).toEqual([false]);
  await page.goto('#/ejercicios');
  await expect(page.getByRole('link', { name: /Subnetting IPv4/ })).toContainText(
    '0 de 1 correctos',
  );
});

test('todos los generadores abren y muestran su enunciado', async ({ page }) => {
  await page.goto('#/ejercicios');
  const links = page.getByRole('main').getByRole('link');
  await expect(links.first()).toBeVisible();
  const count = await links.count();
  expect(count).toBeGreaterThanOrEqual(7);
  for (let i = 0; i < count; i++) {
    await page.goto('#/ejercicios');
    await links.nth(i).click();
    await expect(page.locator('#variant')).toBeVisible();
    await expect(page.locator('main .card').first()).not.toBeEmpty();
  }
});
