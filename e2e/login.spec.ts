import { test, expect } from '@playwright/test';

test('login page exposes supported sign-in methods without demo credentials', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Masuk dengan Google' })).toBeVisible();
  await expect(page.getByText(/owner123|kasir123|akun demo/i)).toHaveCount(0);
  await expect(page.getByLabel('Email')).toHaveValue('');
});

test('owner can sign in and open dashboard', async ({ page }) => {
  const email = process.env.E2E_OWNER_EMAIL;
  const password = process.env.E2E_OWNER_PASSWORD;
  test.skip(!email || !password, 'Set E2E_OWNER_EMAIL and E2E_OWNER_PASSWORD for Firebase-backed E2E.');

  await page.goto('/login');
  await page.getByLabel('Email').fill(email!);
  await page.getByLabel('Kata sandi').fill(password!);
  await page.getByRole('button', { name: 'Masuk ke dasbor' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/Selamat Datang/)).toBeVisible();
});

test('cashier cannot access owner-only pages', async ({ page }) => {
  const email = process.env.E2E_CASHIER_EMAIL;
  const password = process.env.E2E_CASHIER_PASSWORD;
  test.skip(!email || !password, 'Set E2E_CASHIER_EMAIL and E2E_CASHIER_PASSWORD for Firebase-backed E2E.');

  await page.goto('/login');
  await page.getByLabel('Email').fill(email!);
  await page.getByLabel('Kata sandi').fill(password!);
  await page.getByRole('button', { name: 'Masuk ke dasbor' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/Selamat Datang/)).toBeVisible();
  await expect(page.getByRole('link', { name: /Keuangan/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Laporan/ })).toHaveCount(0);
});
