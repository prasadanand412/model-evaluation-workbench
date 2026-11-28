import { test, expect } from '@playwright/test';
import { enterWorkbench } from './helpers';
import { resolve } from 'node:path';

const configured = process.env.E2E_CONFIGURED_AUTH === 'yes';

test(configured ? 'configured authentication retains guest access' : 'unconfigured authentication retains guest access', async ({ page }) => {
  await page.goto('/');
  await enterWorkbench(page);
  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    configured ? 'Continue with Google' : 'Authentication is not configured',
  );
  await page.getByRole('button', { name: 'Close' }).click();
  await page
    .getByLabel('Choose CSV file')
    .setInputFiles(resolve('tests/fixtures/run-a.csv'));
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await expect(page.getByText('18 / 20 correct')).toBeVisible();
});

test('session transitions preserve the active workbench', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(`(async () => {
    const {default: React} = await import('/node_modules/.vite/deps/react.js');
    const {default: {createRoot}} = await import('/node_modules/.vite/deps/react-dom_client.js');
    const {AuthProvider} = await import('/src/features/auth/AuthProvider.tsx');
    const {default: App} = await import('/src/app/App.tsx');
    window.testAuth = { callback: null, unsubscribed: 0 };
    const client = { auth: { onAuthStateChange(callback) {
      window.testAuth.callback = callback;
      return {data:{subscription:{unsubscribe(){window.testAuth.unsubscribed++}}}};
    }}};
    const el = document.createElement('div');
    document.body.replaceChildren(el);
    const root = createRoot(el);
    window.testAuth.root = root;
    root.render(React.createElement(AuthProvider,{client},React.createElement(App)));
  })()`);
  await enterWorkbench(page);
  await expect(page.getByRole('button', { name: 'Account' })).toBeVisible();
  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page.getByRole('dialog')).toContainText('Checking your session');
  await page.evaluate(`window.testAuth.callback('INITIAL_SESSION', null)`);
  await expect(page.getByRole('dialog')).toContainText(
    'Guest mode is available',
  );
  await page.getByRole('button', { name: 'Close' }).click();
  await page
    .getByLabel('Choose CSV file')
    .setInputFiles(resolve('tests/fixtures/run-a.csv'));
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await page.getByLabel('Classification threshold').fill('0.46');
  await expect(page.getByText('18 / 20 correct')).toBeVisible();
  await page.evaluate(
    `window.testAuth.callback('SIGNED_IN', { user: { id: 'test-user' } })`,
  );
  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page.getByRole('dialog')).toContainText('Signed in');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByLabel('Classification threshold')).toHaveValue('0.46');
  await expect(page.getByText('18 / 20 correct')).toBeVisible();
  await page.evaluate(`window.testAuth.callback('SIGNED_OUT', null)`);
  await expect(page.getByLabel('Classification threshold')).toHaveValue('0.46');
  await enterWorkbench(page, 'comparison');
  const csv = [
    'id,true_label,score',
    ...Array.from({ length: 26 }, (_, i) => `case-${i},1,0.9`),
  ].join('\n');
  for (const side of ['A', 'B'] as const) {
    const panel = page.getByRole('region', { name: `Model ${side} import` });
    await panel
      .locator('input[type=file]')
      .setInputFiles({
        name: `${side}.csv`,
        mimeType: 'text/csv',
        buffer: Buffer.from(csv),
      });
    await panel.getByRole('button', { name: `Validate Model ${side}` }).click();
  }
  await page.getByLabel('Model A name').fill('My baseline');
  await page.getByLabel('Model B threshold').fill('0.7');
  await page.getByRole('button', { name: 'Correct in both (26)' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.evaluate(
    `window.testAuth.callback('SIGNED_IN', { user: { id: 'test-user' } })`,
  );
  await expect(page.getByLabel('Model A name')).toHaveValue('My baseline');
  await expect(page.getByLabel('Model B threshold')).toHaveValue('0.7');
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Correct in both (26)' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(`window.testAuth.callback('SIGNED_OUT', null)`);
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.evaluate(`window.testAuth.root.unmount()`);
  expect(await page.evaluate(`window.testAuth.unsubscribed`)).toBe(1);
});
