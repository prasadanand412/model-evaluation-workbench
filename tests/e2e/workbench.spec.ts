import { test, expect } from '@playwright/test';
import { enterWorkbench } from './helpers';
import { resolve } from 'node:path';

test('imports, evaluates, filters, replaces and resets predictions locally', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.goto('/', { waitUntil: 'networkidle' });
  await enterWorkbench(page);
  page.on('request', (request) => requests.push(request.url()));
  await expect(
    page.getByRole('heading', { name: 'See the story behind the score.' }),
  ).toBeVisible();
  await page
    .getByLabel('Choose CSV file')
    .setInputFiles(resolve('tests/fixtures/run-a.csv'));
  await expect(page.getByText('run-a.csv')).toBeVisible();
  await expect(page.getByLabel('Example ID')).toHaveValue('example_id');
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(page.getByText('18 / 20 correct')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '2 False negatives' }),
  ).toBeVisible();
  await page.getByRole('button', { name: '2 False negatives' }).click();
  await expect(page.getByText('scene-03')).toBeVisible();
  await expect(page.getByText('scene-01')).toHaveCount(0);
  await page.getByLabel('Classification threshold').fill('0.46');
  await expect(page.getByText('scene-03')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '1 False negatives' }),
  ).toBeVisible();
  await page
    .getByRole('combobox', { name: /Filter/ })
    .selectOption('False positives');
  await expect(page.getByText('scene-05')).toBeVisible();
  await page
    .getByLabel('Choose CSV file')
    .setInputFiles(resolve('tests/fixtures/run-b.csv'));
  await expect(
    page.getByRole('heading', { name: 'See the story behind the score.' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(
    page.getByRole('button', { name: '2 False positives' }),
  ).toBeVisible();
  const rows = Array.from({ length: 26 }, (_, i) => `private-${i + 1},1,1`);
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'pages.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['id,true_label,score', ...rows].join('\n')),
  });
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('private-26', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByText('private-1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(
    page.getByRole('heading', { name: 'See the story behind the score.' }),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test('requires explicit mapping for ambiguous headers and shows actionable validation errors', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'ambiguous.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('id,example_id,target,score\na,001,yes,0.5'),
  });
  await expect(page.getByLabel('Example ID')).toHaveValue('');
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(page.getByText('MISSING_COLUMN')).toBeVisible();
  await page.getByLabel('Example ID').selectOption('example_id');
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(page.getByText('INVALID_LABEL')).toBeVisible();
  await expect(page.getByText('1 rows · 0 valid · 1 invalid')).toBeVisible();
});

test('accepts a dropped CSV', async ({ page }) => {
  await page.goto('/');
  await enterWorkbench(page);
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(['example_id,true_label,score\n001,1,0.5'], 'drop.csv', {
        type: 'text/csv',
      }),
    );
    return data;
  });
  await page
    .locator('main.layout:not(.compare-layout) .dropzone')
    .dispatchEvent('drop', { dataTransfer: transfer });
  await expect(page.getByText('drop.csv')).toBeVisible();
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(page.getByText('001', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: '1 True positives' }),
  ).toBeVisible();
});

test('previews ambiguous input and clears obsolete diagnostics after remapping', async ({
  page,
}) => {
  const ids = ['001', 'aBc', 'A B', 'A  B'];
  await page.goto('/');
  await enterWorkbench(page);
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'mapping.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      [
        'id,example_id,target,truth,score',
        ...ids.map((id) => `unused,${id},bad,1,0.8`),
      ].join('\n'),
    ),
  });
  const preview = page.getByRole('table', { name: 'First 3 rows' });
  await expect(preview.getByRole('columnheader')).toHaveText([
    'id',
    'example_id',
    'target',
    'truth',
    'score',
  ]);
  expect(
    await preview.locator('tbody td:nth-child(2)').allTextContents(),
  ).toEqual(ids.slice(0, 3));
  await expect(
    page.getByText(/Higher scores indicate stronger evidence for class 1/),
  ).toBeVisible();
  await expect(page.getByText(/could not be matched uniquely/)).toBeVisible();
  await expect(page.getByLabel('Example ID')).toHaveValue('');
  await page.getByLabel('Example ID').selectOption('example_id');
  const validate = page.getByRole('button', { name: 'Validate and evaluate' });
  await validate.click();
  await expect(page.getByRole('alert')).toContainText('INVALID_LABEL');
  await expect(page.getByText('4 rows · 0 valid · 4 invalid')).toBeVisible();
  await page.getByLabel('True label').selectOption('truth');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText(/rows · .* valid · .* invalid/)).toHaveCount(0);
  await validate.click();
  await expect(page.getByText('4 / 4 correct')).toBeVisible();
  const rendered = page.locator('.predictions tbody td:first-child');
  expect(await rendered.allTextContents()).toEqual(ids);
  expect(await rendered.allInnerTexts()).toEqual(ids);
});

test('keyboard picker, dashboard widths and prediction header contrast', async ({
  page,
}) => {
  await page.goto('/');
  await enterWorkbench(page);
  // Register file-chooser interception before keyboard navigation begins.
  const chooser = page.waitForEvent('filechooser');
  const picker = page.getByRole('button', { name: 'Choose CSV file' });
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Account' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(picker).toBeFocused();
  expect(
    await picker.evaluate(
      (el) =>
        el.matches(':focus-visible') &&
        parseFloat(getComputedStyle(el).outlineWidth) > 0 &&
        getComputedStyle(el).outlineStyle !== 'none',
    ),
  ).toBe(true);
  await page.keyboard.press('Enter');
  await (await chooser).setFiles(resolve('tests/fixtures/run-a.csv'));
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Reset' })).toBeFocused();
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  const header = page.locator('.predictions th').first();
  await expect(header).toBeVisible();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  const ratio = await header.evaluate((el) => {
    function luminance(rgb: string) {
      const [r, g, b] = (rgb.match(/\d+/g) ?? []).map((channel) => {
        const value = Number(channel) / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    let surface: Element | null = el;
    while (
      surface &&
      getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)'
    )
      surface = surface.parentElement;
    const bg = luminance(
      surface ? getComputedStyle(surface).backgroundColor : 'rgb(255,255,255)',
    );
    const fg = luminance(getComputedStyle(el).color);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  console.log('Prediction header contrast', ratio.toFixed(2));
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});
