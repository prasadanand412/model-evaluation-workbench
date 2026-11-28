import { expect, test } from '@playwright/test';

test.describe('public pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 740 } });

  test('landing and linked guides have distinct metadata and readable HTML', async ({
    page,
  }) => {
    const localOrigin = new URL((await page.goto('/'))!.url()).origin;
    const outside: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== localOrigin)
        outside.push(request.url());
    });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'A score is a summary',
    );
    await expect(
      page.getByText(/Evaluate a binary classifier from a CSV/),
    ).toBeVisible();
    const seenTitles = new Set<string>();
    const seenDescriptions = new Set<string | null>();
    const record = async () => {
      seenTitles.add(await page.title());
      seenDescriptions.add(
        await page.locator('meta[name="description"]').getAttribute('content'),
      );
      const json = await page
        .locator('script[type="application/ld+json"]')
        .textContent();
      expect(JSON.parse(json ?? '')['@context']).toBe('https://schema.org');
    };
    await record();
    await page.getByRole('link', { name: 'Model comparison' }).click();
    await expect(
      page.getByRole('heading', { name: 'What is paired model evaluation?' }),
    ).toBeVisible();
    await record();
    await page.getByRole('link', { name: 'CSV format' }).click();
    await expect(page.locator('pre')).toContainText('scene-03,1,0.46');
    await record();
    await page.getByRole('link', { name: 'Privacy and data handling' }).click();
    await expect(
      page.getByRole('heading', { name: 'Can I use it without an account?' }),
    ).toBeVisible();
    await record();
    expect(seenTitles.size).toBe(4);
    expect(seenDescriptions.size).toBe(4);
    expect(outside).toEqual([]);
    await page.getByRole('link', { name: 'Open the workbench' }).click();
    await expect(page).toHaveURL(/#onboarding$/);
  });
});

test('auth callback pages set noindex while the clean landing can be indexed', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await page.goto('/?error=access_denied');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex',
  );
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
});
