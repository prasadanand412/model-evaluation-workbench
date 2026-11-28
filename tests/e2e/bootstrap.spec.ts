import { expect, test } from '@playwright/test';
import { enterWorkbench } from './helpers';

test('opens the bootstrap page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /a score is a summary/i })).toBeVisible();
  await enterWorkbench(page);
  await expect(page.locator('#stage')).toBeHidden();
  await expect(
    page.getByRole('heading', {
      name: 'Understand your predictions.',
      level: 1,
    }),
  ).toBeVisible();
});

test('landing scrolls into onboarding over the shader background', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#stage')).toBeVisible();
  await expect(page.locator('#source')).toHaveAttribute('loop', '');
  await expect(page.locator('#source')).toHaveJSProperty('muted', true);
  await expect(page.locator('#source')).toHaveAttribute('src', /sakura-source\.mp4$/);
  const link = page.getByRole('link', { name: /scroll to the workbench/i });
  await expect(link).toHaveAttribute('href', '#onboarding');
  await link.click();
  await expect(page.locator('#onboarding')).toBeInViewport();
  await expect(
    page.getByRole('heading', { name: /there.s more behind the score/i }),
  ).toBeVisible();
});

test('onboarding asks how to continue before entering the workbench', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the workbench' }).click();
  const prompt = page.getByRole('dialog', {
    name: /how do you want in/i,
  });
  await expect(prompt).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Continue as guest' })).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(prompt.getByRole('button', { name: 'Create account' })).toBeVisible();

  await prompt.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog', { name: 'Account' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Open the workbench' }).click();
  await page.getByRole('button', { name: 'Continue as guest' }).click();
  await expect(
    page.getByRole('heading', { name: 'Understand your predictions.' }),
  ).toBeVisible();
});

test('onboarding opens comparison directly', async ({ page }) => {
  await page.goto('/');
  await enterWorkbench(page, 'comparison');
  await expect(page.getByRole('region', { name: 'Model A import' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Model B import' })).toBeVisible();
});
