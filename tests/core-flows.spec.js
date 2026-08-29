import { expect, test } from '@playwright/test';

const storageKey = 'buiten_db_v1';

async function seedDatabase(page, db) {
  await page.addInitScript(({ key, value }) => {
    sessionStorage.setItem('buiten_seen_loader', '1');
    if(!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
  }, { key: storageKey, value: db });
}

async function readDatabase(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
}

function demoUser(id, name, email) {
  return { id, name, email, cart: [], wishlist: [], orders: [] };
}

test('standalone login opens the demo profile dialog without page errors', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/login.html');
  await page.getByRole('button', { name: 'Open Login Panel' }).click();

  await expect(page.locator('#authModal')).toHaveAttribute('aria-hidden', 'false');
  expect(pageErrors).toEqual([]);
});

test('demo sign-in and profile creation render only non-sensitive fields', async ({ page }) => {
  await seedDatabase(page, {
    users: [demoUser('USR-1', 'Ari', 'ari@example.com')],
    session: null
  });
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Login' }).click();

  await expect(page.locator('.auth-tab[data-mode="login"]')).toHaveText('Use Demo Profile');
  await expect(page.locator('#loginForm input')).toHaveCount(1);
  await page.locator('.auth-tab[data-mode="signup"]').click();
  await expect(page.locator('.auth-tab[data-mode="signup"]')).toHaveText('Create Demo Profile');
  await expect(page.locator('#signupForm input')).toHaveCount(2);
  await expect(page.locator('input[type="password"], input[type="date"]')).toHaveCount(0);
});

test('creating a demo profile stores only allowed normalized fields', async ({ page }) => {
  await seedDatabase(page, { users: [], session: null });
  await page.goto('/index.html');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.locator('.auth-tab[data-mode="signup"]').click();
  await page.locator('#signupName').fill('  Nara  ');
  await page.locator('#signupEmail').fill(' NARA@Example.COM ');
  await page.locator('#signupForm').evaluate((form) => form.requestSubmit());

  await expect(page).toHaveURL(/account\.html$/);
  const db = await readDatabase(page);
  expect(db.users).toEqual([
    expect.objectContaining({
      id: expect.stringMatching(/^USR-/),
      name: '  Nara  ',
      email: 'nara@example.com',
      cart: [],
      wishlist: [],
      orders: []
    })
  ]);
  expect(db.users[0]).not.toHaveProperty('password');
  expect(db.users[0]).not.toHaveProperty('passwordHash');
  expect(db.users[0]).not.toHaveProperty('birthdate');
});

test('account tabs show only the selected panel', async ({ page }) => {
  const user = demoUser('USR-1', 'Ari', 'ari@example.com');
  await seedDatabase(page, { users: [user], session: { loggedInUserId: user.id } });
  await page.goto('/account.html');

  await page.getByRole('button', { name: 'Wishlist' }).click();
  await expect(page.locator('#wishlist')).toBeVisible();
  await expect(page.locator('#orders')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Wishlist' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('#settings')).toBeVisible();
  await expect(page.locator('#wishlist')).toBeHidden();
});

test('catalog wishlist toggle becomes active then inactive', async ({ page }) => {
  const user = demoUser('USR-1', 'Ari', 'ari@example.com');
  await seedDatabase(page, { users: [user], session: { loggedInUserId: user.id } });
  await page.goto('/catalog.html');

  const wishlist = page.locator('.wishlist-btn[data-id="1"]');
  await wishlist.click();
  await expect(wishlist).toHaveClass(/active/);
  await wishlist.click();
  await expect(wishlist).not.toHaveClass(/active/);
});

test('catalog adds one cart item after repeated wishlist toggles', async ({ page }) => {
  const user = demoUser('USR-1', 'Ari', 'ari@example.com');
  await seedDatabase(page, { users: [user], session: { loggedInUserId: user.id } });
  await page.goto('/catalog.html');

  await page.locator('.wishlist-btn[data-id="1"]').click();
  await page.locator('.wishlist-btn[data-id="1"]').click();
  await page.locator('.add-cart-btn[data-id="1"]').click();

  const db = await readDatabase(page);
  expect(db.users[0].cart).toEqual([{ productId: 1, qty: 1 }]);
});

test('profile email update rejects another existing normalized email without data loss', async ({ page }) => {
  const current = demoUser('USR-1', 'Ari', 'ari@example.com');
  const other = demoUser('USR-2', 'Bima', 'bima@example.com');
  await seedDatabase(page, {
    users: [current, other],
    session: { loggedInUserId: current.id }
  });
  page.on('dialog', (dialog) => dialog.dismiss());
  await page.goto('/account.html');
  await page.locator('#settings').evaluate((panel) => {
    panel.hidden = false;
    panel.style.display = 'block';
  });
  await page.locator('#profileName').fill('Ari Updated');
  await page.locator('#profileEmail').fill(' BIMA@EXAMPLE.COM ');
  await page.locator('#profileForm').evaluate((form) => form.requestSubmit());

  const db = await readDatabase(page);
  expect(db.users).toEqual([current, other]);
  await expect(page.locator('#profileStatus')).toHaveText(/already in use/i);
});
