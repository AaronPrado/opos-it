import { test, expect, optionIndex, readStore, startPractice } from './fixtures';

test.describe('Práctica con corrección inmediata', () => {
  test('elegir, cambiar, marcar seguridad y corregir; los fallos van a falladas y al repaso', async ({
    page,
  }) => {
    await startPractice(page, 'modulo=si', 3);
    const corregir = page.getByRole('button', { name: /^Corregir/ });
    await expect(corregir).toBeDisabled();

    // Enter with nothing chosen does nothing.
    await page.keyboard.press('Enter');
    await expect(page.getByText(/La respuesta correcta es/)).toHaveCount(0);

    // Answer wrong on purpose, change the choice once, mark "Dudo".
    const wrong = await optionIndex(page, 'wrong');
    const correct = await optionIndex(page, 'correct');
    await page.keyboard.press(String(correct + 1));
    await page.keyboard.press(String(wrong + 1));
    await page.getByRole('radio', { name: /Dudo/ }).click();
    await expect(page.getByText(/La respuesta correcta es/)).toHaveCount(0);
    await corregir.click();
    await expect(page.getByText('Incorrecto.')).toBeVisible();
    await expect(page.getByRole('radio', { name: /Dudo/ })).toBeDisabled();
    await page.keyboard.press('Enter');

    // Second question: correct and sure.
    await page.keyboard.press(String((await optionIndex(page, 'correct')) + 1));
    await page.keyboard.press('Enter');
    await expect(page.getByText('Correcto.')).toBeVisible();
    await page.keyboard.press('Enter');

    // Third: "No la sé" reveals as blank.
    await page.getByRole('button', { name: /No la sé/ }).click();
    await expect(page.getByText('En blanco.')).toBeVisible();
    await page
      .getByRole('button', { name: /^Terminar/ })
      .first()
      .click();

    await expect(page.getByRole('heading', { name: 'Resultado de la práctica' })).toBeVisible();
    const answers = await readStore<{
      correct: boolean;
      chosen: number | null;
      confidence: string;
    }>(page, 'answers');
    expect(answers.map((a) => [a.correct, a.chosen === null, a.confidence])).toEqual([
      [false, false, 'doubt'],
      [true, false, 'sure'],
      [false, true, 'sure'],
    ]);
    // Wrong answer -> failed list; wrong and blank -> spaced repetition.
    expect(await readStore(page, 'failed')).toHaveLength(1);
    expect(await readStore(page, 'leitner')).toHaveLength(2);

    await page.getByRole('button', { name: 'Repetir con la misma configuración' }).click();
    await expect(page.getByText(/de 3$/)).toBeVisible();
  });

  test('sin sesión no aparece «Ver en los apuntes» ni tras corregir ni en la revisión', async ({
    page,
  }) => {
    // The E2E build has no Supabase: the private notes are never offered.
    await startPractice(page, 'modulo=bd', 1);
    await page.keyboard.press(String((await optionIndex(page, 'correct')) + 1));
    await page.keyboard.press('Enter');
    await expect(page.getByText('Correcto.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver en los apuntes' })).toHaveCount(0);
    await page
      .getByRole('button', { name: /^Terminar/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { name: 'Resultado de la práctica' })).toBeVisible();
    await page.locator('details summary').first().click();
    await expect(page.locator('details[open]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Ver en los apuntes' })).toHaveCount(0);
  });

  test('sin dificultad o estado marcados no hay preguntas y se explica', async ({ page }) => {
    await page.goto('#/practica');
    for (const d of ['Básica', 'Media', 'Alta']) await page.getByLabel(d).uncheck();
    await expect(page.getByText(/Ninguna pregunta cumple/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Empezar/ })).toBeDisabled();
  });

  test('desde el temario se practica un tema concreto', async ({ page }) => {
    await page.goto('#/temario');
    await page.getByText('Bases de datos', { exact: true }).click();
    await page
      .getByRole('row', { name: /Normalización/ })
      .getByRole('link', { name: 'Practicar' })
      .click();
    await page.getByRole('button', { name: /^Empezar/ }).click();
    await expect(page.getByText('Normalización (1FN–FNBC)')).toBeVisible();
  });
});
