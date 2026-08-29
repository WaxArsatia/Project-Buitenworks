import { expect, test } from '@playwright/test';

test('home page loads with its local stylesheet and script without console errors', async ({ page }) => {
  const assetResponses = new Map();
  const consoleErrors = [];

  page.on('response', (response) => {
    const pathname = new URL(response.url()).pathname;
    if (pathname === '/styles.css' || pathname === '/scripts.js') {
      assetResponses.set(pathname, response.status());
    }
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  await page.goto('/index.html');

  await expect(page).toHaveTitle('Buitenworks');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(assetResponses.get('/styles.css')).toBe(200);
  expect(assetResponses.get('/scripts.js')).toBe(200);
  expect(consoleErrors).toEqual([]);
});

test('every site HTML route returns OK', async ({ request }) => {
  const routes = [
    '/index.html',
    '/about.html',
    '/account.html',
    '/archives.html',
    '/catalog.html',
    '/community.html',
    '/login.html'
  ];

  for (const route of routes) {
    const response = await request.get(route);
    expect(response.status(), `${route} should return HTTP 200`).toBe(200);
  }
});

test('catalog renders five product cards', async ({ page }) => {
  await page.goto('/catalog.html');

  await expect(page.locator('#products .product-card')).toHaveCount(5);
});

test('community renders six gallery articles', async ({ page }) => {
  await page.goto('/community.html');

  await expect(page.locator('.masonry-grid > article')).toHaveCount(6);
});
