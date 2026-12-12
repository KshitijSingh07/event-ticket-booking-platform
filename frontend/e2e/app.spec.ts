import { test, expect } from '@playwright/test';

const unique = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

test('user can register, discover a seeded event, book tickets and cancel the booking', async ({ page }) => {
  const email = `e2e-${unique()}@example.test`;
  await page.goto('/register');
  await page.getByLabel('Your name').fill('Encore E2E User');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill('E2E-Password-42!');
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page.getByText('Encore E2E User')).toBeVisible();

  await expect(page.getByRole('heading', { name: /life is better/i })).toBeVisible();
  await page.getByRole('link', { name: 'Indie Music Night' }).click();
  await expect(page.getByText('Choose tickets')).toBeVisible();
  await page.getByRole('button', { name: /confirm booking/i }).click();
  await expect(page.locator('p.notice')).toContainText(/booking confirmed/i);

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
  const bookingRow = page.locator('.booking-row').filter({ hasText: 'Indie Music Night' });
  await expect(bookingRow).toBeVisible();
  await bookingRow.getByRole('button', { name: 'Cancel' }).click();
  await expect(bookingRow.getByText('CANCELLED')).toBeVisible();
});

test('admin can create, update, add seats to and delete an event', async ({ page }) => {
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const eventCode = `E2E-${unique()}`;
  const eventName = `E2E Admin Event ${unique()}`;
  const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const localDateTime = new Date(future.getTime() - future.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

  await page.goto('/login');
  await page.getByLabel('Email address').fill(process.env.ADMIN_EMAIL || 'admin@example.com');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /^log in/i }).click();
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await page.getByRole('link', { name: 'Admin' }).click();

  const createForm = page.locator('.admin-form').first();
  await createForm.getByLabel('Event code').fill(eventCode);
  await createForm.getByLabel('Event name').fill(eventName);
  await createForm.getByLabel('Venue').fill('E2E Test Venue');
  await createForm.getByLabel('Category').fill('Concert');
  await createForm.getByLabel('Description').fill('Automated browser test event');
  await createForm.getByLabel('Start date & time').fill(localDateTime);
  await createForm.getByLabel('Price (paise)').fill('12500');
  await createForm.getByLabel('Available seats').fill('20');
  await createForm.getByRole('button', { name: /publish event/i }).click();
  await expect(page.getByText('Event created.')).toBeVisible();

  const eventRow = page.locator('.admin-event').filter({ hasText: eventCode });
  await expect(eventRow).toBeVisible();
  await eventRow.getByRole('button', { name: 'Edit' }).click();
  const editForm = page.locator('.edit-form');
  await editForm.getByLabel('Event name').fill(`${eventName} Updated`);
  await editForm.getByRole('button', { name: /save changes/i }).click();
  await expect(page.getByText('Event updated.')).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept('5'));
  await eventRow.getByRole('button', { name: /seats/i }).click();
  await expect(eventRow).toContainText('25 seats');

  page.once('dialog', (dialog) => dialog.accept());
  await eventRow.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.admin-event').filter({ hasText: eventCode })).toHaveCount(0);
});

