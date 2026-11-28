import type { Page } from '@playwright/test';

export async function enterWorkbench(
  page: Page,
  mode: 'single' | 'comparison' = 'single',
) {
  await page
    .getByRole('button', {
      name: mode === 'single' ? 'Open the workbench' : 'Compare two models',
    })
    .click();
  const prompt = page.getByRole('dialog', { name: /how do you want in/i });
  if (await prompt.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Continue as guest' }).click();
  }
}
