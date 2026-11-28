import { test, expect, type Page } from '@playwright/test';
import { enterWorkbench } from './helpers';
import { readFile } from 'node:fs/promises';
import Papa from 'papaparse';

async function importCsv(page: Page, side: 'A' | 'B', text: string) {
  const panel = page.getByRole('region', { name: `Model ${side} import` });
  await panel
    .locator('input[type=file]')
    .setInputFiles({
      name: `${side}.csv`,
      mimeType: 'text/csv',
      buffer: Buffer.from(text),
    });
  await panel.getByRole('button', { name: `Validate Model ${side}` }).click();
}

test('exports all groups with exact rows, current settings and keyboard activation', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await enterWorkbench(page);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await enterWorkbench(page, 'comparison');
  await importCsv(
    page,
    'A',
    'id,true_label,score\n001,1,0.2\nnew,1,0.8\nwrong,1,0.1\ncorrect,0,0.1\nA-only,0,0.1',
  );
  await importCsv(
    page,
    'B',
    'id,true_label,score\n001,1,0.8\nnew,1,0.2\nwrong,1,0.1\ncorrect,0,0.1\nB-only,0,0.1',
  );
  await page.getByLabel('Model A name').fill('Baseline model');
  await page.getByLabel('Model B name').fill('New model');
  const cases = [
    { title: 'Fixed by B (1)', key: 'fixedByB', id: '001' },
    { title: 'New mistakes in B (1)', key: 'newMistakesInB', id: 'new' },
    { title: 'Wrong in both (1)', key: 'wrongInBoth', id: 'wrong' },
    { title: 'Correct in both (1)', key: 'correctInBoth', id: 'correct' },
  ];
  for (const item of cases) {
    await page.getByRole('button', { name: item.title }).click();
    const button = page.getByRole('button', {
      name: 'Export selected group as CSV',
    });
    await button.focus();
    const pending = page.waitForEvent('download');
    await page.keyboard.press('Enter');
    const download = await pending;
    expect(download.suggestedFilename()).toBe(
      `${item.key}-Baseline-model-vs-New-model.csv`,
    );
    const parsed = Papa.parse<Record<string, string>>(
      await readFile((await download.path())!, 'utf8'),
      { header: true },
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toHaveLength(1);
    expect(parsed.data[0].example_id).toBe(item.id);
    expect(parsed.data[0].group).toBe(item.key);
    expect(parsed.data[0].model_a_name).toBe('Baseline model');
    expect(parsed.data[0].model_b_name).toBe('New model');
    expect(parsed.data[0].model_a_threshold).toBe('0.5');
    expect(parsed.data[0].model_b_threshold).toBe('0.5');
  }
  await page.getByLabel('Model B threshold').fill('0.9');
  await page.getByRole('button', { name: 'Wrong in both (2)' }).click();
  const pending = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Export selected group as CSV' })
    .click();
  const download = await pending;
  const rows = Papa.parse<Record<string, string>>(
    await readFile((await download.path())!, 'utf8'),
    { header: true },
  ).data;
  expect(rows.map((row) => row.example_id)).toEqual(['001', 'wrong']);
  expect(rows.map((row) => row.model_b_prediction)).toEqual(['0', '0']);
  expect(rows.every((row) => row.model_b_threshold === '0.9')).toBe(true);
  await page.getByRole('button', { name: 'Fixed by B (0)' }).click();
  await expect(
    page.getByRole('button', { name: 'Export selected group as CSV' }),
  ).toBeDisabled();
  expect(requests).toEqual([]);
});

test('export is unavailable for conflicting and disjoint runs', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  await importCsv(page, 'A', 'id,true_label,score\n001,1,0.5');
  await importCsv(page, 'B', 'id,true_label,score\n001,0,0.5');
  await expect(page.getByText('Conflicting ground-truth labels')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Export selected group as CSV' }),
  ).toHaveCount(0);
  await importCsv(page, 'B', 'id,true_label,score\nother,1,0.5');
  await expect(page.getByText(/No common example IDs/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Export selected group as CSV' }),
  ).toHaveCount(0);
});
