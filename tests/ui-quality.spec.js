const { test, expect } = require('@playwright/test');

const routes = [
  '/index.html',
  '/catalog.html',
  '/community.html',
  '/archives.html',
  '/about.html',
  '/account.html',
  '/login.html',
];

async function visitWithoutLoader(page, route) {
  await page.addInitScript(() => sessionStorage.setItem('buiten_seen_loader', '1'));
  await page.goto(route);
}

function overlaps(a, b) {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

test('every page fits a 390px viewport without document-level horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of routes) {
    await visitWithoutLoader(page, route);
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions, route).toEqual({ clientWidth: 390, scrollWidth: 390 });
  }
});

test('mobile navigation keeps the logo, all links, cart, and demo-profile action visible without overlap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of routes) {
    await visitWithoutLoader(page, route);
    const controls = [
      page.locator('.nav-left'),
      ...await page.locator('.nav-center a').all(),
      page.locator('#cartBtn'),
      page.locator('#loginBtn'),
    ];
    expect(controls, `${route} control count`).toHaveLength(7);

    const boxes = [];
    for (const control of controls) {
      await expect(control, route).toBeVisible();
      const box = await control.boundingBox();
      expect(box, route).not.toBeNull();
      expect(box.x, route).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, route).toBeLessThanOrEqual(390);
      boxes.push(box);
    }

    for (let left = 0; left < boxes.length; left += 1) {
      for (let right = left + 1; right < boxes.length; right += 1) {
        expect(overlaps(boxes[left], boxes[right]), `${route}: controls ${left} and ${right}`).toBe(false);
      }
    }
  }
});

test('closed dialogs and cart drawer cannot receive keyboard focus', async ({ page }) => {
  await visitWithoutLoader(page, '/catalog.html');

  for (const selector of ['#cartDrawer', '#authModal', '#checkoutModal']) {
    const overlay = page.locator(selector);
    await expect(overlay).toHaveAttribute('hidden', '');
    await expect(overlay).toHaveAttribute('inert', '');
    const focusResult = await overlay.locator('button, input, select, a[href]').first().evaluate((element) => {
      element.focus();
      return element === document.activeElement;
    });
    expect(focusResult, selector).toBe(false);
  }
});

test('dialog focus enters, stays trapped, closes on Escape, and returns to its opener', async ({ page }) => {
  await visitWithoutLoader(page, '/catalog.html');
  const opener = page.locator('#loginBtn');
  await opener.focus();
  await opener.click();

  const dialog = page.locator('#authModal');
  await expect(dialog).not.toHaveAttribute('hidden', '');
  await expect(dialog).not.toHaveAttribute('inert', '');
  await expect(dialog.locator(':focus')).toHaveCount(1);

  const focusables = dialog.locator('button:visible, input:visible, select:visible, a[href]:visible');
  const last = focusables.last();
  await last.focus();
  await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await expect(page.locator('body > :focus')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveAttribute('hidden', '');
  await expect(dialog).toHaveAttribute('inert', '');
  await expect(opener).toBeFocused();
});

test('closing checkout restores the active cart drawer and its checkout opener', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('buiten_db_v1', JSON.stringify({
    users: [{
      id: 'USR-1',
      name: 'Ari',
      email: 'ari@example.com',
      cart: [{ productId: 1, qty: 1 }],
      wishlist: [],
      orders: [],
    }],
    session: { loggedInUserId: 'USR-1' },
  })));
  await visitWithoutLoader(page, '/catalog.html');
  await page.locator('#cartBtn').click();
  const checkoutOpener = page.locator('#checkoutBtn');
  await checkoutOpener.click();

  const checkout = page.locator('#checkoutModal');
  await expect(checkout.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');

  await expect(checkout).toHaveAttribute('hidden', '');
  await expect(checkout).toHaveAttribute('inert', '');
  await expect(page.locator('#cartDrawer')).not.toHaveAttribute('hidden', '');
  await expect(page.locator('#cartDrawer')).not.toHaveAttribute('inert', '');
  await expect(checkoutOpener).toBeFocused();
});

test('meaningful images have alt text and intrinsic dimensions, and below-fold images are lazy', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of routes) {
    await visitWithoutLoader(page, route);
    const images = await page.locator('img').evaluateAll((nodes) => nodes.map((image) => ({
      alt: image.getAttribute('alt'),
      className: image.className,
      height: image.getAttribute('height'),
      loading: image.getAttribute('loading'),
      src: image.getAttribute('src'),
      top: image.getBoundingClientRect().top,
      width: image.getAttribute('width'),
    })));

    for (const image of images) {
      const meaningful = /product-card|product-thumb|masonry-item/.test(image.className) ||
        /prod\d|community/.test(image.src || '') ||
        /logo/.test(image.className);
      if (meaningful) expect(image.alt, `${route}: ${image.src}`).toBeTruthy();
      expect(Number(image.width), `${route}: ${image.src} width`).toBeGreaterThan(0);
      expect(Number(image.height), `${route}: ${image.src} height`).toBeGreaterThan(0);
      if (image.top >= 844) expect(image.loading, `${route}: ${image.src} below fold`).toBe('lazy');
    }
  }
});

test('reduced-motion first load does not wait for the animated 2.3 second loader', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const startedAt = Date.now();
  await page.goto('/index.html');
  await expect(page.locator('#pageLoader')).toHaveAttribute('hidden', '', { timeout: 800 });
  expect(Date.now() - startedAt).toBeLessThan(800);
});

test('every page has a non-empty description and a working favicon', async ({ page, request }) => {
  for (const route of routes) {
    await visitWithoutLoader(page, route);
    const description = page.locator('meta[name="description"]');
    await expect(description, route).toHaveAttribute('content', /\S/);

    const favicon = page.locator('link[rel~="icon"]');
    await expect(favicon, route).toHaveAttribute('href', /\S/);
    const href = await favicon.getAttribute('href');
    const response = await request.get(new URL(href, page.url()).href);
    expect(response.status(), `${route}: ${href}`).not.toBe(404);
  }
});
