import { test, expect, type Page } from '@playwright/test';
import { enterWorkbench } from './helpers';
import { resolve } from 'node:path';

async function upload(page: Page, side: 'A' | 'B', csv: string) {
  const panel = page.getByRole('region', { name: `Model ${side} import` });
  await panel.locator('input[type=file]').setInputFiles({
    name: `${side}.csv`,
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await panel.getByRole('button', { name: `Validate Model ${side}` }).click();
}
test('compares fixture runs and updates independent thresholds locally', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await enterWorkbench(page);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await enterWorkbench(page, 'comparison');
  for (const side of ['A', 'B'] as const) {
    const panel = page.getByRole('region', { name: `Model ${side} import` });
    await panel
      .locator('input[type=file]')
      .setInputFiles(resolve(`tests/fixtures/run-${side.toLowerCase()}.csv`));
    await panel.getByRole('button', { name: `Validate Model ${side}` }).click();
  }
  await expect(page.getByText(/Shared 20 · A only 0 · B only 0/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Fixed by B (2)' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'New mistakes in B (2)' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Wrong in both (0)' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Correct in both (16)' }),
  ).toBeVisible();
  await expect(page.getByText('scene-03', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'New mistakes in B (2)' }).click();
  await expect(page.getByText('scene-05', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Wrong in both (0)' }).click();
  await expect(page.getByText('No examples in this group.')).toBeVisible();
  await page.getByRole('button', { name: 'Correct in both (16)' }).click();
  await expect(
    page.getByRole('table', { name: 'Model A · shared examples' }),
  ).toContainText('TP 2');
  await expect(
    page.getByRole('table', { name: 'Model B · shared examples' }),
  ).toContainText('TP 4');
  await expect(page.getByRole('row', { name: /Accuracy/ })).toContainText(
    '90.0%',
  );
  await page.getByLabel('Model A threshold').fill('0.46');
  await expect(page.getByLabel('Model B threshold')).toHaveValue('0.5');
  await expect(
    page
      .locator('.panel p')
      .filter({ hasText: /threshold 0.46.*threshold 0.50/ }),
  ).toBeVisible();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole('button', { name: 'Reset comparison' }).click();
  await expect(page.getByText('Waiting for both models')).toBeVisible();
  expect(requests).toEqual([]);
});
test('handles invalid mappings, replacement, unmatched, conflicts and disjoint runs', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  const a = page.getByRole('region', { name: 'Model A import' });
  const b = page.getByRole('region', { name: 'Model B import' });
  await a.locator('input[type=file]').setInputFiles({
    name: 'a.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('x,y,z\n001,1,0.8\nA  B,0,0.2'),
  });
  await a.getByRole('button', { name: 'Validate Model A' }).click();
  await expect(a.getByRole('alert')).toContainText('MISSING_COLUMN');
  await a.getByLabel('Example ID').selectOption('x');
  await a.getByLabel('True label').selectOption('y');
  await a.getByLabel('Score').selectOption('z');
  await a.getByRole('button', { name: 'Validate Model A' }).click();
  await upload(page, 'B', 'id,true_label,score\n001,1,0.6\nB,0,0.2');
  await expect(page.getByText(/Shared 1 · A only 1 · B only 1/)).toBeVisible();
  await expect(page.getByRole('status').filter({hasText:'Unmatched IDs are excluded'})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Paired metrics'})).toBeVisible();
  await page.getByText('Only in A (1)').click();
  await expect(page.getByText('A  B', { exact: true })).toBeVisible();
  await upload(page, 'B', 'id,true_label,score\n001,0,0.6');
  await expect(page.getByText('Conflicting ground-truth labels')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Paired metrics' }),
  ).toHaveCount(0);
  await expect(a.getByText('2 validated examples')).toBeVisible();
  await upload(page, 'A', 'id,true_label,score\nother,1,0.7');
  await expect(page.getByText(/No common example IDs/)).toBeVisible();
  await expect(b.getByText('1 validated examples')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Paired metrics' }),
  ).toHaveCount(0);
});

test('changing Model B threshold leaves Model A threshold unchanged', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  await upload(page, 'A', 'id,true_label,score\n001,1,0.5');
  await upload(page, 'B', 'id,true_label,score\n001,1,0.5');
  await page.getByLabel('Model A threshold').fill('0.4');
  await page.getByLabel('Model B threshold').fill('0.6');
  await expect(page.getByLabel('Model A threshold')).toHaveValue('0.4');
  await expect(page.getByLabel('Model B threshold')).toHaveValue('0.6');
  await expect(
    page.getByRole('button', { name: 'New mistakes in B (1)' }),
  ).toBeVisible();
  await expect(
    page
      .locator('.panel p')
      .filter({ hasText: /threshold 0.40.*threshold 0.60/ }),
  ).toBeVisible();
});

test('comparison group pagination navigates forward and backward', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  const rows = Array.from(
    { length: 30 },
    (_, i) => `case-${String(i + 1).padStart(2, '0')},1,0.9`,
  );
  const csv = ['id,true_label,score', ...rows].join('\n');
  await upload(page, 'A', csv);
  await upload(page, 'B', csv);
  await page.getByRole('button', { name: 'Correct in both (30)' }).click();
  const group = page
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: 'Compare individual examples' }),
    });
  await expect(group.getByText('Page 1 of 2')).toBeVisible();
  await expect(group.getByText('case-01', { exact: true })).toBeVisible();
  await expect(group.getByText('case-26', { exact: true })).toHaveCount(0);
  await group.getByRole('button', { name: 'Next' }).click();
  await expect(group.getByText('Page 2 of 2')).toBeVisible();
  await expect(group.getByText('case-26', { exact: true })).toBeVisible();
  await expect(group.getByText('case-01', { exact: true })).toHaveCount(0);
  await group.getByRole('button', { name: 'Previous' }).click();
  await expect(group.getByText('Page 1 of 2')).toBeVisible();
  await expect(group.getByText('case-01', { exact: true })).toBeVisible();
});

test('accepts dropped CSV files in each comparison panel independently', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  for (const side of ['A', 'B'] as const) {
    const transfer = await page.evaluateHandle((model) => {
      const data = new DataTransfer();
      data.items.add(
        new File(['id,true_label,score\n001,1,0.8'], `drop-${model}.csv`, {
          type: 'text/csv',
        }),
      );
      return data;
    }, side);
    const panel = page.getByRole('region', { name: `Model ${side} import` });
    await panel
      .locator('.dropzone')
      .dispatchEvent('drop', { dataTransfer: transfer });
    await expect(panel.getByText(`drop-${side}.csv`)).toBeVisible();
    await panel.getByRole('button', { name: `Validate Model ${side}` }).click();
    await expect(panel.getByText('1 validated examples')).toBeVisible();
    await transfer.dispose();
  }
  await expect(page.getByText(/Shared 1 · A only 0 · B only 0/)).toBeVisible();
});

test('entered model names appear in comparison overview', async ({ page }) => {
  await page.goto('/');
  await enterWorkbench(page);
  await enterWorkbench(page, 'comparison');
  await upload(page, 'A', 'id,true_label,score\n001,1,0.8');
  await upload(page, 'B', 'id,true_label,score\n001,1,0.8');
  await page.getByLabel('Model A name').fill('Baseline v1');
  await page.getByLabel('Model B name').fill('Candidate v2');
  const overview = page
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: 'Comparison overview' }),
    });
  await expect(
    overview.getByText('Model A: Baseline v1 | Model B: Candidate v2', {
      exact: true,
    }),
  ).toBeVisible();
});
