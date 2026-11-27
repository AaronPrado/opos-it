import { test, expect, optionIndex, readStore, startPractice } from './fixtures';
import type { Page } from '@playwright/test';

async function failOne(page: Page) {
  await startPractice(page, 'modulo=bd&tema=normalizacion', 1);
  await page.keyboard.press(String((await optionIndex(page, 'wrong')) + 1));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Resultado de la práctica' })).toBeVisible();
}

async function errorsExam(page: Page, answer: 'correct' | 'wrong') {
  // Enter through the failed list button, as a user would.
  await page.goto('#/falladas');
  await page.getByRole('link', { name: /^Examen de errores \(\d+\)$/ }).click();
  await page.getByRole('button', { name: /^Empezar/ }).click();
  await page.keyboard.press(String((await optionIndex(page, answer)) + 1));
  await page.getByRole('button', { name: 'Entregar examen' }).click();
  await expect(
    page.getByRole('heading', { name: 'Resultado del examen de errores' }),
  ).toBeVisible();
}

test('lista de falladas y examen de errores: sin duplicados, racha y salida tras 2 aciertos seguidos', async ({
  page,
}) => {
  await page.goto('#/');
  await expect(
    page.getByRole('button', { name: 'No tienes preguntas falladas' }).first(),
  ).toBeDisabled();

  await failOne(page);
  await page.goto('#/');
  await expect(page.getByRole('link', { name: 'Examen de errores (1)' })).toBeVisible();

  // Failing the same question again does not duplicate it.
  await errorsExam(page, 'wrong');
  await expect(page.getByText('Fallada · racha a 0')).toBeVisible();
  let failed = await readStore<{ failCount: number }>(page, 'failed');
  expect(failed).toHaveLength(1);
  expect(failed[0]!.failCount).toBe(2);

  await errorsExam(page, 'correct');
  await expect(page.getByText('Acertada · 1 de 2')).toBeVisible();

  // A failure resets the streak.
  await errorsExam(page, 'wrong');
  await expect(page.getByText('Fallada · racha a 0')).toBeVisible();
  await errorsExam(page, 'correct');
  await errorsExam(page, 'correct');
  await expect(page.getByText('Sale de la lista')).toBeVisible();
  failed = await readStore(page, 'failed');
  expect(failed).toHaveLength(0);

  await page.goto('#/falladas');
  await expect(page.getByRole('button', { name: 'No tienes preguntas falladas' })).toBeDisabled();
});

test('la lista de falladas se filtra y permite quitar preguntas', async ({ page }) => {
  await failOne(page);
  await page.goto('#/falladas');
  await expect(page.getByText('1 preguntas')).toBeVisible();
  await page.locator('main li summary').first().click();
  await page.getByRole('button', { name: 'Quitar de la lista' }).click();
  await expect(page.getByText('No hay preguntas falladas con estos filtros.')).toBeVisible();
});

test('el resultado del examen de errores es completo aunque se reanude tras recargar', async ({
  page,
}) => {
  await startPractice(page, 'modulo=bd&tema=normalizacion', 2);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press(String((await optionIndex(page, 'wrong')) + 1));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  await page.goto('#/falladas');
  await page.getByRole('link', { name: 'Examen de errores (2)' }).click();
  await page.getByLabel(/Inmediata/).check();
  await page.getByRole('button', { name: /^Empezar/ }).click();
  await page.keyboard.press(String((await optionIndex(page, 'correct')) + 1));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.reload();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.keyboard.press(String((await optionIndex(page, 'wrong')) + 1));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Acertada · 1 de 2')).toBeVisible();
  await expect(page.getByText('Fallada · racha a 0')).toBeVisible();
});
