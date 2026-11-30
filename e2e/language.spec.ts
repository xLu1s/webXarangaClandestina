import { expect, test } from '@playwright/test';
import { LOCALE_STORAGE_KEY } from '../src/data/localePreference';
import { routes } from '../src/data/routes';

const pathname = (page: { url: () => string }) => new URL(page.url()).pathname;

test('a fresh visit to / shows Valencian with VA selected', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect.poll(() => pathname(page)).toBe(routes.home.va);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
  await expect(page.locator('h1')).toContainText('On apareix La Clandestina');
  await expect(page.locator('.language-switch a[data-set-locale="va"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.language-switch a[data-set-locale="es"]')).not.toHaveAttribute('aria-current', /./);
  await expect(page.locator('footer a[data-set-locale="va"]')).toHaveAttribute('aria-current', 'page');
});

test('choosing Spanish is remembered the next time / loads', async ({ page }) => {
  await page.goto('/va/');
  await page.locator('.language-switch a[data-set-locale="es"]').click();
  await expect.poll(() => pathname(page)).toBe('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('h1')).toContainText('Donde aparece La Clandestina');
  await expect(page.locator('.language-switch a[data-set-locale="es"]')).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate((key) => localStorage.getItem(key), LOCALE_STORAGE_KEY)).toBe('es');

  await page.goto('/');
  await expect.poll(() => pathname(page)).toBe('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('choosing Valencian sends the next visit to / back to /va/', async ({ page }) => {
  await page.addInitScript(({ key }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, 'es');
  }, { key: LOCALE_STORAGE_KEY });
  await page.goto('/');
  await expect.poll(() => pathname(page)).toBe('/');
  await page.locator('footer a[data-set-locale="va"]').click();
  await expect.poll(() => pathname(page)).toBe(routes.home.va);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');

  await page.goto('/');
  await expect.poll(() => pathname(page)).toBe(routes.home.va);
  await expect(page.locator('.language-switch a[data-set-locale="va"]')).toHaveAttribute('aria-current', 'page');
});

test('indexed Spanish and Valencian URLs stay on the requested language', async ({ page }) => {
  await page.goto(routes.moros.es);
  await expect.poll(() => pathname(page)).toBe(routes.moros.es);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.locator('.language-switch a[data-set-locale="va"]').click();
  await expect.poll(() => pathname(page)).toBe(routes.moros.va);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');

  await page.goto(routes.moros.es);
  await expect.poll(() => pathname(page)).toBe(routes.moros.es);
  await page.goto(routes.zone.es);
  await expect.poll(() => pathname(page)).toBe(routes.zone.es);
  await page.goto(routes.zone.va);
  await expect.poll(() => pathname(page)).toBe(routes.zone.va);
  await page.goto('/');
  await expect.poll(() => pathname(page)).toBe(routes.home.va);
});

test('a non-JS request keeps the Spanish homepage and the Valencian x-default', async ({ request }) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).pathname).toBe('/');
  const html = await response.text();
  expect(html).toContain('<html lang="es">');
  expect(html).toContain('Donde aparece');
  expect(html).toContain('hreflang="x-default" href="https://www.xarangaclandestina.es/va/"');
  expect(html).toContain('data-set-locale="es"');
  expect(html).toContain('data-set-locale="va"');
});
