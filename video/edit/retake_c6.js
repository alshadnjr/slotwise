const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LIVE = 'https://slotwise-chi-coral.vercel.app';
const BACKEND = 'https://slotwise-acma.onrender.com/api/v1';
const RAW = '/Users/alshadh/slotwise-new/video/edit/raw';

async function loginApi(email) {
  const res = await fetch(`${BACKEND}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Demo@1234' }),
  });
  const d = await res.json();
  return d.token || d.accessToken;
}

(async () => {
  const tomorrow = new Date(Date.now() + 24*3600*1000 + 5.5*3600*1000).toISOString().slice(0, 10);
  const s1 = await loginApi('student1@campus.test');
  const admin = await loginApi('admin@campus.test');

  const resData = await (await fetch(`${BACKEND}/resources`, { headers: { Authorization: `Bearer ${s1}` } })).json();
  const c2 = (resData.resources || resData.data || []).find(r => /badminton court 2/i.test(r.name));
  const c2Id = c2.id || c2._id;

  // Create real student1 booking on Court 2 tomorrow 09:00-10:00 IST
  const bStart = new Date(`${tomorrow}T09:00:00+05:30`).toISOString();
  const bEnd = new Date(`${tomorrow}T10:00:00+05:30`).toISOString();
  const bkRes = await fetch(`${BACKEND}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s1}` },
    body: JSON.stringify({ resourceId: c2Id, start: bStart, end: bEnd }),
  });
  const bk = await bkRes.json();
  console.log('Seeded Court 2 booking:', bkRes.status, bk.booking?.id || JSON.stringify(bk));

  const browser = await chromium.launch({ headless: true });

  // Desktop Admin C6
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } },
    slowMo: 60,
  });
  const page = await ctx.newPage();
  await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Admin$/i }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Sign in/i }).last().click();
  await page.waitForURL(/\/app|\/admin/, { timeout: 15000 }).catch(() => {});
  await page.goto(`${LIVE}/admin`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Fill Block a time form for Court 2, tomorrow, 09:00 to 12:00
  const selects = page.locator('select');
  await selects.nth(0).scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await selects.nth(0).selectOption(c2Id).catch(() => {});
  await page.waitForTimeout(400);
  const dateInput = page.locator('input[type="date"]').first();
  if (await dateInput.count() > 0) await dateInput.fill(tomorrow);
  await page.waitForTimeout(400);
  const reasonInput = page.locator('input[type="text"], input:not([type])').first();
  await reasonInput.fill('Court resurfacing');
  await page.waitForTimeout(600);

  // Preview affected bookings
  await page.getByRole('button', { name: /Check what it affects/i }).first().click();
  await page.waitForTimeout(2400);

  // Confirm block
  const confirmBtn = page.getByRole('button', { name: /Block and tell|Confirm|Block now|Yes, block|Block it/i }).first();
  if (await confirmBtn.isVisible().catch(() => false)) {
    await confirmBtn.click();
    await page.waitForTimeout(2400);
  }

  // Scroll to Audit log
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  await page.waitForTimeout(3200);

  const av = page.video();
  await page.close();
  if (av) {
    const src = await av.path();
    fs.copyFileSync(src, path.join(RAW, 'C6_admin_block.webm'));
    fs.unlinkSync(src);
  }
  await ctx.close();

  // Phone student1 /alerts showing the REAL maintenance notice (no strike!)
  const pCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    recordVideo: { dir: RAW, size: { width: 780, height: 1688 } },
    slowMo: 60,
  });
  const sp = await pCtx.newPage();
  await sp.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  await sp.getByRole('button', { name: /^Student$/i }).click();
  await sp.waitForTimeout(300);
  await sp.getByRole('button', { name: /Sign in/i }).last().click();
  await sp.waitForURL(/\/app/, { timeout: 15000 }).catch(() => {});
  await sp.goto(`${LIVE}/alerts`, { waitUntil: 'networkidle' });
  await sp.waitForTimeout(3200);
  const pv = sp.video();
  await sp.close();
  if (pv) {
    const src = await pv.path();
    fs.copyFileSync(src, path.join(RAW, 'C6_student_notice.webm'));
    fs.unlinkSync(src);
  }
  await pCtx.close();

  // Cleanup: lift the block & cancel booking if still active
  const blocksData = await (await fetch(`${BACKEND}/admin/blocks`, { headers: { Authorization: `Bearer ${admin}` } })).json();
  for (const bl of (blocksData.blocks || blocksData.data || [])) {
    if (/resurfacing/i.test(bl.reason || '')) {
      const r = await fetch(`${BACKEND}/admin/blocks/${bl.id || bl._id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${admin}` } });
      console.log('Lifted test block:', r.status);
    }
  }
  if (bk.booking?.id) {
    const cr = await fetch(`${BACKEND}/bookings/${bk.booking.id}/cancel`, {
      method: 'POST', headers: { Authorization: `Bearer ${s1}`, 'Content-Type': 'application/json' }, body: '{}'
    });
    console.log('Booking cleanup status:', cr.status);
  }

  await browser.close();
  console.log('C6 RETAKE & CLEANUP DONE!');
})().catch(e => { console.error(e); process.exit(1); });
