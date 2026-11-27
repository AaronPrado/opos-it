import { test, expect, optionIndex, startPractice } from './fixtures';

test('las preguntas falladas entran en el repaso al día siguiente y suben de caja al acertarlas', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await startPractice(page, 'modulo=si&tema=redes', 2);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press(String((await optionIndex(page, 'wrong')) + 1));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  await page.goto('#/repaso');
  await expect(page.getByText(/preguntas para repasar hoy/)).toContainText('0');
  await expect(page.getByText(/Próximo repaso: .*2 preguntas/)).toBeVisible();

  await page.clock.setSystemTime(new Date('2026-12-02T09:00:00'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Repasar 2 preguntas' })).toBeVisible();
  await page.getByRole('button', { name: 'Repasar 2 preguntas' }).click();
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press(String((await optionIndex(page, 'correct')) + 1));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Repaso terminado' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver al repaso' }).click();
  await expect(page.getByRole('row', { name: /^2 2 días 2$/ })).toBeVisible();
});
