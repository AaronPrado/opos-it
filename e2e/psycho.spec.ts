import { test, expect } from './fixtures';

test('psicotécnico: ronda con tiempo, saltar y resultado con explicaciones', async ({ page }) => {
  await page.clock.install();
  await page.goto('#/psicotecnico');
  await page.locator('#ps-minutes').fill('1');
  await page.getByRole('button', { name: 'Empezar' }).click();
  for (let i = 0; i < 5; i++) await page.keyboard.press(String((i % 4) + 1));
  await page.keyboard.press('b');
  await expect(page.getByText('6 respondidas')).toBeVisible();
  await page.clock.fastForward('01:05');
  await expect(page.getByRole('heading', { name: 'Resultado del psicotécnico' })).toBeVisible();
  await expect(page.getByRole('term').filter({ hasText: 'Saltadas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fallos y saltadas' })).toBeVisible();
});
