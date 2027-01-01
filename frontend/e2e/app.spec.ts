import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, who: 'Student' | 'Staff' | 'Admin') {
  await page.goto('/login');
  await page.getByRole('button', { name: who, exact: true }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/app$/);
  // The shell must know who signed in without a reload.
  await expect(page.getByRole('button', { name: /^Notifications/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
}
async function openTomorrow(page: Page, slot: string) {
  await page.goto('/r/r1');
  await page.getByRole('group', { name: 'Day' }).getByRole('button').nth(1).click();
  await page.getByRole('button', { name: `${slot} Free` }).click();
}
const tomorrow = () => new Date(Date.now() + 330 * 60_000 + 86_400_000).toISOString().slice(0, 10);

test('books a slot end to end', async ({ page }) => {
  await signIn(page, 'Student');
  await openTomorrow(page, '6:00 PM');
  await page.getByRole('button', { name: 'Book 6:00 PM' }).click();
  await expect(page.getByRole('heading', { name: 'You are booked' })).toBeVisible();
  await page.getByRole('link', { name: 'View my bookings' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Badminton Court 1' })).toBeVisible();
});

test('late in the evening the lists and the timetable show tomorrow', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T17:45:00Z')); // 11:15 PM on campus
  await page.goto('/app');
  await expect(page.getByText(/^[1-9]\d* free tomorrow$/).first()).toBeVisible();
  await expect(page.getByText(/free today/)).toHaveCount(0);
  await page.goto('/r/r1');
  const days = page.getByRole('group', { name: 'Day' }).getByRole('button');
  await expect(days.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await days.nth(0).click();
  await expect(days.nth(0)).toHaveAttribute('aria-pressed', 'true');
});

test('lost race offers the waitlist, and the offer can be taken', async ({ page }) => {
  await signIn(page, 'Student');
  await openTomorrow(page, '8:00 PM');
  await page.getByRole('button', { name: 'Book 8:00 PM' }).click();
  await expect(page.getByRole('heading', { name: 'Someone booked this first' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pick another time' })).toBeVisible();
  await expect(page.getByText('Or take one of the next free slots:')).toBeVisible();
  await page.getByRole('button', { name: 'Join waitlist' }).click();
  await expect(page.getByText('Your position:')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: '8:00 PM Booked' })).toBeVisible();
  await page.getByRole('button', { name: 'Take this slot' }).click({ timeout: 40_000 });
  await expect(page.getByText('It is yours.')).toBeVisible();
});

test('checks in with the venue code', async ({ page }) => {
  await signIn(page, 'Student');
  await page.goto('/me');
  await page.getByRole('button', { name: 'Check in', exact: true }).click();
  await page.getByLabel('Character 1').fill('ABC234');
  await page.getByRole('button', { name: 'Confirm check in' }).click();
  await expect(page.getByText('Checked in', { exact: true })).toBeVisible();
});

test('warns before a late cancel', async ({ page }) => {
  await signIn(page, 'Student');
  await page.goto('/me');
  await page
    .getByRole('article')
    .filter({ hasText: 'Badminton Court 2' })
    .getByRole('button', { name: 'Cancel booking' })
    .click();
  await expect(page.getByText('This counts as a strike.')).toBeVisible();
});

test('staff add a walk-in', async ({ page }) => {
  await signIn(page, 'Staff');
  await page.goto('/staff');
  await page.getByLabel('Day', { exact: true }).fill(tomorrow());
  await page.getByLabel('Name', { exact: true }).fill('Paper Register Person');
  await page.getByRole('button', { name: 'Add walk-in' }).click();
  await expect(page.getByText('Added for Paper Register Person.')).toBeVisible();
});

test('admin sees affected bookings before blocking', async ({ page }) => {
  await signIn(page, 'Admin');
  await page.goto('/admin');
  await page.getByLabel('Reason', { exact: true }).fill('Floor repair');
  await page.getByRole('button', { name: 'Check what it affects' }).click();
  await expect(page.getByText('1 booking will be cancelled')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm block' }).click();
  await expect(page.getByText('Blocked. 1 cancelled')).toBeVisible();
});

test('admin lifts a block after coming back, and changes a rule', async ({ page }) => {
  await signIn(page, 'Admin');
  await page.goto('/admin');
  await page.getByLabel('Reason', { exact: true }).fill('Floor repair');
  await page.getByRole('button', { name: 'Check what it affects' }).click();
  await page.getByRole('button', { name: 'Confirm block' }).click();
  await expect(page.getByText('Blocked. 1 cancelled')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Lift the block on Badminton Court 1/ }).click();
  await expect(page.getByText('Nothing is blocked.')).toBeVisible();
  await page.getByLabel('Bookings per person').fill('3');
  await page.getByRole('button', { name: 'Save rules' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
});

test('the i buttons explain a step by tap and by keyboard, also inside a sheet', async ({
  page,
}) => {
  await signIn(page, 'Student');
  await page.goto('/r/r1');
  const button = page.getByRole('button', { name: 'About the timetable' });
  const text = page.getByText('Green is free.');
  await expect(text).toBeHidden();
  await button.click();
  await expect(text).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(text).toBeHidden();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(text).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(text).toBeHidden();

  await openTomorrow(page, '6:00 PM');
  await page.getByRole('button', { name: 'About the house rules' }).click();
  await expect(page.getByText('They keep a few early birds')).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: 'How we handle this' }).click();
  await expect(page).toHaveURL(/edge-cases#two-courts$/);
  await expect(
    page.getByRole('heading', { name: 'One person books both courts for the same hour' }),
  ).toBeInViewport();
});

test('no sideways scroll and no serious axe issues on any route', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, 'Admin');
  const routes = [
    '/',
    '/login',
    '/register',
    '/about',
    '/edge-cases',
    '/app',
    '/r/r1',
    '/me',
    '/alerts',
    '/profile',
    '/waitlist',
    '/bookings/b1',
  ];
  const problems: string[] = [];
  for (const route of [...routes, '/staff', '/admin', '/missing']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(700); // data and the 220 ms route fade
    for (const width of [page.viewportSize()!.width, 360]) {
      const height = page.viewportSize()!.height;
      const before = page.viewportSize()!.width;
      await page.setViewportSize({ width, height });
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const over = scrollWidth - width; // innerWidth grows with overflow on phones
      if (over > 0) problems.push(`${route} overflows by ${over}px at ${width}`);
      await page.setViewportSize({ width: before, height });
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    for (const v of violations)
      if (v.impact === 'serious' || v.impact === 'critical')
        problems.push(`${route}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  }
  expect(problems).toEqual([]);
});

test('landing shows everything with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const text of [
    'Book the court. Not the argument.',
    'I said first',
    'One slot, one owner.',
    'How it works',
    'Check in with a code',
    'Badminton Court 1',
    'Dhanya, SKCET',
    'Your slot is waiting.',
  ]) {
    const item = page.getByText(text, { exact: true }).first();
    await item.scrollIntoViewIfNeeded();
    await expect(item).toBeVisible();
    const opacity = await item.evaluate((el) => {
      let value = 1;
      for (let n: Element | null = el; n; n = n.parentElement)
        value *= Number(getComputedStyle(n).opacity);
      return value;
    });
    expect(opacity, text).toBe(1);
  }
});

test('landing plays to the end with full motion and no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.evaluate((n) => scrollTo(0, (document.body.scrollHeight * n) / 12), i + 1);
    await page.waitForTimeout(250);
  }
  await expect(page.getByRole('link', { name: "See what's free" }).last()).toBeInViewport();
  expect(errors).toEqual([]);
});
