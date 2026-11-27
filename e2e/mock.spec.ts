import { test, expect, optionIndex, readStore } from './fixtures';
import type { Page } from '@playwright/test';

async function startMock(page: Page, count: number, minutes = 60) {
  await page.goto('#/simulacro');
  await page.locator('#m-count').fill(String(count));
  await page.locator('#m-minutes').fill(String(minutes));
  await page.getByRole('button', { name: /^Empezar simulacro/ }).click();
  await expect(page.getByText(new RegExp(`de ${count}$`))).toBeVisible();
}

/** First number in a text, Spanish format ("7,78 / 20" -> 7.78). */
const num = (s: string) => Number(/-?\d+(?:,\d+)?/.exec(s)![0].replace(',', '.'));

test('la nota aplica la fórmula estándar y se puede navegar, quitar respuestas y entregar', async ({
  page,
}) => {
  await startMock(page, 6);
  // 3 correct, 2 wrong, 1 blank.
  const plan: ('correct' | 'wrong' | 'blank')[] = [
    'correct',
    'wrong',
    'correct',
    'blank',
    'wrong',
    'correct',
  ];
  for (const p of plan) {
    if (p !== 'blank') await page.keyboard.press(String((await optionIndex(page, p)) + 1));
    await page.keyboard.press('Enter');
  }
  // Last Enter on the last question finishes: go back instead to test navigation first.
  await expect(page.getByRole('heading', { name: 'Resultado del simulacro' })).toBeVisible();

  const nota = num(await page.locator('main section.card p.num').first().innerText());
  // Standard penalty with 4 options: net = 3 - 2/3 = 2.333; grade = net / 6 * 20 = 7.78
  expect(nota).toBeCloseTo(((3 - 2 / 3) / 6) * 20, 1);
  await expect(page.getByText('No llegas al mínimo (8/20)')).toBeVisible();
  const sessions = await readStore<{
    mode: string;
    summary: { correct: number; wrong: number; blank: number };
  }>(page, 'sessions');
  expect(sessions.find((x) => x.mode === 'mock')!.summary).toMatchObject({
    correct: 3,
    wrong: 2,
    blank: 1,
  });
  // Wrong answers go to the failed list.
  expect(await readStore(page, 'failed')).toHaveLength(2);
});

test('navegación entre preguntas, quitar respuesta y aviso al entregar', async ({ page }) => {
  await startMock(page, 4);
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText(/^Pregunta 1/)).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Opciones' }).getByRole('button', { pressed: true }),
  ).toHaveCount(1);
  await page.getByRole('button', { name: /Quitar respuesta/ }).click();
  await expect(
    page.getByRole('list', { name: 'Opciones' }).getByRole('button', { pressed: true }),
  ).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Preguntas' })
    .getByRole('button', { name: 'Pregunta 3' })
    .click();
  await expect(page.getByText(/^Pregunta 3/)).toBeVisible();

  const message = new Promise<string>((resolve) =>
    page.once('dialog', (d) => resolve(d.message())),
  );
  await page.getByRole('button', { name: 'Entregar examen' }).click();
  expect(await message).toContain('Hay 4 preguntas sin responder');
  await expect(page.getByRole('heading', { name: 'Resultado del simulacro' })).toBeVisible();

  // Clicking the current section goes back to the setup.
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Simulacro' })
    .click();
  await expect(page.getByRole('button', { name: /^Empezar simulacro/ })).toBeVisible();
});

test('un simulacro interrumpido se reanuda tras recargar', async ({ page }) => {
  await startMock(page, 5);
  await page.keyboard.press('2');
  await page.getByRole('radio', { name: /Dudo/ }).click();
  await page.keyboard.press('Enter');
  await page.reload();
  await expect(page.getByText('Tienes un simulacro sin terminar.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText(/^Pregunta 2/)).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Preguntas' })
    .getByRole('button', { name: /Pregunta 1/ })
    .click();
  await expect(page.getByRole('radio', { name: /Dudo/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Entregar examen' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado del simulacro' })).toBeVisible();
  await page.goto('#/');
  await page.goto('#/simulacro');
  await expect(page.getByText('Tienes un simulacro sin terminar.')).toHaveCount(0);
});

test('al agotarse el tiempo el simulacro se entrega solo', async ({ page }) => {
  await page.clock.install();
  await startMock(page, 3, 1);
  await page.keyboard.press('1');
  await page.clock.fastForward('01:05');
  await expect(page.getByRole('heading', { name: 'Resultado del simulacro' })).toBeVisible();
});

test('estrategia en blanco: dejar en blanco las respuestas a ciegas cambia la nota', async ({
  page,
}) => {
  await startMock(page, 4);
  // One wrong answer marked "a ciegas": leaving it blank would raise the grade.
  await page.keyboard.press(String((await optionIndex(page, 'wrong')) + 1));
  await page.getByRole('radio', { name: /A ciegas/ }).click();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press(String((await optionIndex(page, 'correct')) + 1));
    await page.keyboard.press('Enter');
  }
  const row = page.getByRole('row', { name: /marcadas «a ciegas»/ });
  await expect(row).toContainText('1');
  await expect(row).toContainText('+');
});
