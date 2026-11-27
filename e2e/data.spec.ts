import { test, expect, readStore } from './fixtures';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('importar preguntas en CSV, revisarlas y hacer copia de seguridad', async ({ page }) => {
  const csv = join(tmpdir(), `opos-it-${Date.now()}.csv`);
  writeFileSync(
    csv,
    'enunciado,A,B,C,D,correcta,modulo,tema,fuente,explicacion\n' +
      '"¿Qué puerto usa HTTPS?",80,443,8080,22,B,desp,http,propia,"HTTPS usa el 443."\n' +
      'Sin explicación,a,b,c,,A,bd,er,ia,\n',
  );
  await page.goto('#/datos');
  await page.locator('input[type=file]').first().setInputFiles(csv);
  await expect(page.getByText(/1 preguntas válidas y/)).toBeVisible();
  await expect(page.getByText(/Fila 2: falta la explicación/)).toBeVisible();
  await page.getByRole('button', { name: 'Importar 1 preguntas' }).click();
  await expect(page.getByText('Se han importado 1 preguntas.')).toBeVisible();

  // The imported question appears in the review page and can be verified.
  await page.goto('#/revision');
  await page.locator('#reviewer').fill('Tester');
  await page.locator('#r-source').selectOption('own');
  await expect(page.getByText('¿Qué puerto usa HTTPS?')).toBeVisible();
  await page.getByRole('button', { name: /^Verificar/ }).click();
  await expect(page.getByText(/verificada\./)).toBeVisible();
  const reviews = await readStore<{ status: string; by: string }>(page, 'reviews');
  expect(reviews).toEqual([expect.objectContaining({ status: 'verified', by: 'Tester' })]);

  // Backup and restore.
  await page.goto('#/datos');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar copia' }).click();
  const file = join(tmpdir(), `opos-it-backup-${Date.now()}.json`);
  await (await download).saveAs(file);
  await page.locator('input[type=file]').nth(1).setInputFiles(file);
  await expect(page.getByText('Copia restaurada.')).toBeVisible();
  expect(await readStore(page, 'localQuestions')).toHaveLength(1);
  expect(await readStore(page, 'reviews')).toHaveLength(1);
});

test('ajustes: tema oscuro y fecha del examen', async ({ page }) => {
  await page.goto('#/ajustes');
  await page.locator('#theme').selectOption('dark');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.locator('#exam-date').fill('2027-02-20');
  await page.goto('#/');
  await expect(page.getByText('20 de febrero de 2027')).toBeVisible();
});
