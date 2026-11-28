import { test, expect } from '@playwright/test';
import { enterWorkbench } from './helpers';

test('reduced motion preserves the mobile workflow without requesting decorative media', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requested: string[] = [];
  page.on('request', (req) => {
    if (/block-print\.js|sakura-source\.mp4/.test(req.url()))
      requested.push(req.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('.static-backdrop')).toBeVisible();
  await expect(page.locator('#stage, #source')).toHaveCount(0);
  const link = page.getByRole('link', { name: /scroll to the workbench/i });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#onboarding')).toBeInViewport();
  await enterWorkbench(page, 'comparison');
  await expect(
    page.getByRole('region', { name: 'Model B import' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(requested).toEqual([]);
});

for (const cause of ['WebGL', 'video'] as const) {
  test(
    cause + ' failure offers keyboard recovery to a static landing page',
    async ({ page }) => {
      if (cause === 'WebGL') {
        await page.addInitScript(() => {
          const getContext = HTMLCanvasElement.prototype.getContext;
          Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
            value: function (type: string, ...options: unknown[]) {
              return type.includes('webgl')
                ? null
                : Reflect.apply(getContext, this, [type, ...options]);
            },
          });
        });
      } else {
        await page.route('**/sakura-source.mp4', (route) => route.abort());
      }
      await page.goto('/');
      const heading = page.getByRole('heading', {
        name: 'The background is unavailable.',
      });
      await expect(heading).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(
        page.getByRole('button', { name: 'Continue without animation' }),
      ).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('heading', { name: /a score is a summary/i }),
      ).toBeVisible();
      await expect(page.locator('#stage, #source')).toHaveCount(0);
      await enterWorkbench(page);
      await expect(
        page.getByRole('button', { name: 'Choose CSV file' }),
      ).toBeVisible();
    },
  );
}

test('an unexpected render failure reaches the root fallback and recovers on reload', async ({
  page,
}) => {
  await page.route('**/src/app/App.tsx', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "export default function App(){throw Error('synthetic render failure')}",
    }),
  );
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'The workbench could not continue.' }),
  ).toBeFocused();
  await page.unroute('**/src/app/App.tsx');
  await page.getByRole('button', { name: 'Reload the workbench' }).click();
  await expect(
    page.getByRole('heading', { name: /a score is a summary/i }),
  ).toBeVisible();
});

test('motion can be paused with the keyboard and reduced motion takes effect while open', async ({
  page,
}) => {
  await page.goto('/');
  const pause = page.getByRole('button', { name: 'Pause background' });
  await expect(pause).toBeVisible();
  await pause.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#source')).toHaveJSProperty('paused', true);
  await expect(
    page.getByRole('button', { name: 'Play background' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(pause).toBeVisible();
  await expect(page.locator('#source')).toHaveJSProperty('paused', false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#stage, #source')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(pause).toBeVisible();
});
