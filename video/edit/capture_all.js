const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LIVE = 'https://slotwise-chi-coral.vercel.app';
const BACKEND = 'https://slotwise-acma.onrender.com/api/v1';
const RAW = '/Users/alshadh/slotwise-new/video/edit/raw';
fs.mkdirSync(RAW, { recursive: true });

const events = {};
function logEvent(clip, t0, type, label, x = null, y = null, extra = {}) {
  if (!events[clip]) events[clip] = [];
  events[clip].push({ t: +((Date.now() - t0) / 1000).toFixed(3), type, label, x, y, ...extra });
}

async function tapWithLog(page, locator, clip, t0, label, pauseBefore = 700, pauseAfter = 600) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(pauseBefore);
  const box = await locator.boundingBox();
  let x = null, y = null;
  if (box) {
    x = Math.round(box.x + box.width / 2);
    y = Math.round(box.y + box.height / 2);
  }
  logEvent(clip, t0, 'tap', label, x, y);
  await locator.click();
  await page.waitForTimeout(pauseAfter);
  return { x, y };
}

async function loginApi(email, password) {
  const res = await fetch(`${BACKEND}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`Login failed for ${email}: ${res.status}`);
  const data = await res.json();
  return data.token || data.accessToken || '';
}

async function apiGet(token, p) {
  const res = await fetch(`${BACKEND}${p}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function apiPost(token, p, body = {}) {
  const res = await fetch(`${BACKEND}${p}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
}

async function apiDelete(token, p) {
  const res = await fetch(`${BACKEND}${p}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

async function saveVideo(page, destName) {
  const v = page.video();
  await page.close();
  if (v) {
    const src = await v.path();
    const dest = path.join(RAW, destName);
    fs.copyFileSync(src, dest);
    console.log(`Saved ${destName}`);
    return dest;
  }
  return null;
}

async function getNextDayDate() {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  // Campus is IST (+05:30)
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

(async () => {
  const tomorrow = await getNextDayDate();
  console.log('Using tomorrow date (IST):', tomorrow);

  // Clean tracking for post-capture cleanup
  const cleanup = { s1Bookings: [], s2Bookings: [], s1Waitlist: [], s2Waitlist: [], blocks: [], staffBookings: [] };

  // Pre-warm tokens for cleanup & finding resource IDs
  const s1Token = await loginApi('student1@campus.test', 'Demo@1234');
  const s2Token = await loginApi('student2@campus.test', 'Demo@1234');
  const staffToken = await loginApi('staff@campus.test', 'Demo@1234');
  const adminToken = await loginApi('admin@campus.test', 'Demo@1234');

  const resData = await apiGet(s1Token, '/resources');
  const resources = resData.resources || resData.data || resData || [];
  const court1 = resources.find(r => /badminton court 1/i.test(r.name)) || resources[0];
  const court2 = resources.find(r => /badminton court 2/i.test(r.name)) || resources[1];
  console.log('Court 1:', court1?.id || court1?._id, court1?.name);
  console.log('Court 2:', court2?.id || court2?._id, court2?.name);
  const c1Id = court1.id || court1._id;
  const c2Id = court2.id || court2._id;

  // Find free slots on Court 1 tomorrow
  const avail1 = await apiGet(s1Token, `/resources/${c1Id}/availability?date=${tomorrow}`);
  const free1 = (avail1.slots || []).filter(s => s.status === 'free');
  console.log(`Court 1 free slots on ${tomorrow}:`, free1.length, free1.slice(0, 6).map(s => s.start));

  // Snapshot initial booking IDs so we only cancel what WE created
  const initS1 = new Set(((await apiGet(s1Token, '/bookings/me')).bookings || []).map(b => b.id || b._id));
  const initS2 = new Set(((await apiGet(s2Token, '/bookings/me')).bookings || []).map(b => b.id || b._id));

  const browser = await chromium.launch({ headless: true });

  // =========================================================================
  // C1: Desktop landing hero + slow scroll through every section
  // =========================================================================
  try {
    console.log('\n--- Recording C1 (Landing Hero + Scroll) ---');
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } },
      slowMo: 60,
    });
    const page = await ctx.newPage();
    await page.goto(LIVE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1800);
    const t0 = Date.now();
    logEvent('C1', t0, 'section', 'Hero');
    await page.waitForTimeout(2600);

    // Smooth incremental scroll through page height
    const maxY = await page.evaluate(() => Math.max(0, document.body.scrollHeight - window.innerHeight));
    const steps = 65;
    for (let i = 1; i <= steps; i++) {
      const target = Math.round((maxY * i) / steps);
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'smooth' }), target);
      await page.waitForTimeout(230);
    }
    await page.waitForTimeout(1400);
    // Scroll back up to show Browse / CTA briefly
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(800);
    logEvent('C1', t0, 'end', 'C1 done');
    await saveVideo(page, 'C1_landing.webm');
    await ctx.close();
  } catch (e) { console.error('C1 error:', e); }

  // Also grab C1b: public /app browse (no login needed!)
  try {
    console.log('\n--- Recording C1b (Public Browse /app) ---');
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } },
      slowMo: 60,
    });
    const page = await ctx.newPage();
    await page.goto(`${LIVE}/app`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const t0 = Date.now();
    logEvent('C1b', t0, 'section', 'Public live timetable');
    await page.waitForTimeout(2200);
    await page.evaluate(() => window.scrollTo({ top: 550, behavior: 'smooth' }));
    await page.waitForTimeout(2400);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await page.waitForTimeout(1500);
    logEvent('C1b', t0, 'end', 'C1b done');
    await saveVideo(page, 'C1b_browse.webm');
    await ctx.close();
  } catch (e) { console.error('C1b error:', e); }

  // =========================================================================
  // C2: Phone — student1 demo chip sign-in, browse, Badminton Court 1, pick free slot, Book, ticket appears
  // =========================================================================
  try {
    console.log('\n--- Recording C2 (Phone Booking Flow) ---');
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      recordVideo: { dir: RAW, size: { width: 780, height: 1688 } },
      slowMo: 60,
    });
    const page = await ctx.newPage();
    await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    const t0 = Date.now();

    // Tap Student demo chip
    await tapWithLog(page, page.getByRole('button', { name: /^Student$/i }), 'C2', t0, 'Student demo chip', 700, 700);
    // Tap Sign in
    await tapWithLog(page, page.getByRole('button', { name: /Sign in/i }).last(), 'C2', t0, 'Sign in', 700, 3200);
    await page.waitForURL(/\/app/, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);

    // Open Badminton Court 1
    await tapWithLog(page, page.locator(`a[href="/r/${c1Id}"]`).first(), 'C2', t0, 'Badminton Court 1', 700, 1800);
    await page.waitForLoadState('networkidle').catch(() => {});

    // Tap Sat Jan 2 (tomorrow)
    await tapWithLog(page, page.getByRole('button', { name: /Sat|Jan 2/i }).first(), 'C2', t0, 'Select Sat Jan 2', 700, 1500);

    // Pick a free slot (e.g. 10:00 AM or first Free button)
    const slotBtn = page.locator('button', { hasText: /Free/i }).nth(3);
    const slotText = (await slotBtn.innerText().catch(() => '10:00 AM')).replace(/\s+/g, ' ');
    console.log('C2 picking slot:', slotText);
    await tapWithLog(page, slotBtn, 'C2', t0, `Pick slot ${slotText}`, 700, 900);

    // Tap confirm Book button inside sheet
    const bookBtn = page.getByRole('button', { name: /Book|Confirm/i }).last();
    await tapWithLog(page, bookBtn, 'C2', t0, 'Confirm Book', 700, 2600);

    // Navigate to /me to show ticket clearly if not already there
    if (!page.url().includes('/me')) {
      await page.goto(`${LIVE}/me`, { waitUntil: 'networkidle' });
    }
    await page.waitForTimeout(2600);
    logEvent('C2', t0, 'end', 'C2 done');
    await saveVideo(page, 'C2_student_book.webm');
    await ctx.close();
  } catch (e) { console.error('C2 error:', e); }

  // =========================================================================
  // C3: Phone — TWO contexts (student1 + student2) racing the SAME free slot within 100ms
  // =========================================================================
  try {
    console.log('\n--- Recording C3 (Two-Phone Race Condition) ---');
    // Re-query availability on Court 1 tomorrow for a guaranteed free slot
    const av = await apiGet(s1Token, `/resources/${c1Id}/availability?date=${tomorrow}`);
    const raceCandidates = (av.slots || []).filter(s => s.status === 'free');
    const raceSlot = raceCandidates[Math.min(6, raceCandidates.length - 1)] || raceCandidates[0];
    console.log('C3 race slot:', raceSlot?.start);

    // Helper to prepare a phone context logged in & viewing the exact slot sheet
    async function prepRacer(email, name) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        recordVideo: { dir: RAW, size: { width: 780, height: 1688 } },
        slowMo: 40,
      });
      const page = await ctx.newPage();
      await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
      await page.fill('input[type="email"]', email);
      await page.fill('input[type="password"]', 'Demo@1234');
      await page.getByRole('button', { name: /Sign in/i }).last().click();
      await page.waitForURL(/\/app/, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(800);
      await page.goto(`${LIVE}/r/${c1Id}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      await page.getByRole('button', { name: /Sat|Jan 2/i }).first().click();
      await page.waitForTimeout(1000);
      // Format race slot label e.g. "2:00 PM"
      const dt = new Date(raceSlot.start);
      const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      console.log(`${name} looking for slot label: ${timeStr}`);
      const btn = page.locator('button', { hasText: timeStr }).first();
      await btn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      return { ctx, page, btn, timeStr };
    }

    const r1 = await prepRacer('student1@campus.test', 'student1');
    const r2 = await prepRacer('student2@campus.test', 'student2');

    // Sync timestamp marker
    const t0 = Date.now();
    await Promise.all([r1.page.waitForTimeout(1200), r2.page.waitForTimeout(1200)]);

    // Open booking sheet on both
    await Promise.all([r1.btn.click(), r2.btn.click()]);
    await Promise.all([r1.page.waitForTimeout(1200), r2.page.waitForTimeout(1200)]);

    const b1 = r1.page.getByRole('button', { name: /Book|Confirm/i }).last();
    const b2 = r2.page.getByRole('button', { name: /Book|Confirm/i }).last();
    const box1 = await b1.boundingBox();
    const box2 = await b2.boundingBox();
    logEvent('C3', t0, 'race_tap', 'Simultaneous Book tap',
      box1 ? Math.round(box1.x + box1.width / 2) : null,
      box1 ? Math.round(box1.y + box1.height / 2) : null,
      { s2x: box2 ? Math.round(box2.x + box2.width / 2) : null, s2y: box2 ? Math.round(box2.y + box2.height / 2) : null }
    );

    // Fire BOTH book clicks simultaneously (<100ms)
    await Promise.all([b1.click(), b2.click()]);
    await Promise.all([r1.page.waitForTimeout(3000), r2.page.waitForTimeout(3000)]);

    // Check which one got the conflict and tap Join waitlist if visible
    for (const [label, r] of [['s1', r1], ['s2', r2]]) {
      const wlBtn = r.page.getByRole('button', { name: /waitlist|join/i }).first();
      if (await wlBtn.isVisible().catch(() => false)) {
        console.log(`${label} sees waitlist button — joining!`);
        await tapWithLog(r.page, wlBtn, 'C3', t0, `${label} Join waitlist`, 700, 1800);
      }
    }
    await Promise.all([r1.page.waitForTimeout(2000), r2.page.waitForTimeout(2000)]);
    logEvent('C3', t0, 'end', 'C3 done');

    await saveVideo(r1.page, 'C3_student1.webm');
    await saveVideo(r2.page, 'C3_student2.webm');
    await r1.ctx.close();
    await r2.ctx.close();
  } catch (e) { console.error('C3 error:', e); }

  // =========================================================================
  // C4: Phone — student1 /me ticket + check-in window + real waitlist position
  // =========================================================================
  try {
    console.log('\n--- Recording C4 (Ticket, Check-in Window & Waitlist) ---');
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      recordVideo: { dir: RAW, size: { width: 780, height: 1688 } },
      slowMo: 60,
    });
    const page = await ctx.newPage();
    await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Student$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Sign in/i }).last().click();
    await page.waitForURL(/\/app/, { timeout: 15000 }).catch(() => {});
    await page.goto(`${LIVE}/me`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    const t0 = Date.now();
    logEvent('C4', t0, 'section', 'My bookings ticket');
    await page.waitForTimeout(2800);
    await page.evaluate(() => window.scrollTo({ top: 450, behavior: 'smooth' }));
    await page.waitForTimeout(2600);
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
    await page.waitForTimeout(2600);
    logEvent('C4', t0, 'end', 'C4 done');
    await saveVideo(page, 'C4_ticket_waitlist.webm');
    await ctx.close();
  } catch (e) { console.error('C4 error:', e); }

  // =========================================================================
  // C5: Desktop — Staff desk walk-in + manual check-in view
  // =========================================================================
  try {
    console.log('\n--- Recording C5 (Staff Walk-in & Desk) ---');
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW, size: { width: 1920, height: 1080 } },
      slowMo: 60,
    });
    const page = await ctx.newPage();
    await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Staff$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Sign in/i }).last().click();
    await page.waitForURL(/\/app|\/staff/, { timeout: 15000 }).catch(() => {});
    await page.goto(`${LIVE}/staff`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1800);
    const t0 = Date.now();

    // Change Day input to tomorrow so timeline & walk-ins show free slots
    const dateInput = page.locator('input[type="date"]').first();
    if (await dateInput.count() > 0) {
      await dateInput.fill(tomorrow);
      await page.waitForTimeout(1600);
    }

    // Fill walk-in name and add
    const nameInput = page.locator('input[type="text"], input:not([type])').first();
    if (await nameInput.count() > 0) {
      await nameInput.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      await nameInput.fill('Rohan Mehta (Register #14)');
      await page.waitForTimeout(700);
      const addBtn = page.getByRole('button', { name: /Add walk-in/i }).first();
      await tapWithLog(page, addBtn, 'C5', t0, 'Add walk-in', 700, 2200);
    }

    // Scroll to show Check in code section & timeline
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.scrollTo({ top: 550, behavior: 'smooth' }));
    await page.waitForTimeout(2200);
    logEvent('C5', t0, 'end', 'C5 done');
    await saveVideo(page, 'C5_staff.webm');
    await ctx.close();
  } catch (e) { console.error('C5 error:', e); }

  // =========================================================================
  // C6: Admin block on Court 2 with affected bookings preview, confirm, student notice, audit log
  // =========================================================================
  let tempCourt2BookingId = null;
  let createdBlockId = null;
  try {
    console.log('\n--- Recording C6 (Admin Block + Student Notice + Audit Log) ---');
    // First create a real student1 booking on Court 2 tomorrow 09:00-10:00 IST so affected preview is REAL!
    const bStart = new Date(`${tomorrow}T09:00:00+05:30`).toISOString();
    const bEnd = new Date(`${tomorrow}T10:00:00+05:30`).toISOString();
    const bk = await apiPost(s1Token, '/bookings', { resourceId: c2Id, start: bStart, end: bEnd });
    if (bk.ok) {
      tempCourt2BookingId = bk.data.booking?.id || bk.data.booking?._id || bk.data.id;
      console.log('Created temporary Court 2 booking for affected preview:', tempCourt2BookingId);
    } else {
      console.log('Court 2 09:00 booking note:', bk.status, JSON.stringify(bk.data));
    }

    // Desktop Admin capture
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
    const t0 = Date.now();

    // Pause on stats tiles
    await page.waitForTimeout(1800);

    // Select Badminton Court 2 in Block a time form
    const resSelect = page.locator('select').first();
    await resSelect.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await resSelect.selectOption(c2Id).catch(() => {});
    await page.waitForTimeout(700);

    // Set reason
    const reasonInput = page.locator('input[type="text"], input:not([type])').first();
    await reasonInput.fill('Court resurfacing');
    await page.waitForTimeout(600);

    // Preview button
    const prevBtn = page.getByRole('button', { name: /Check what it affects|Preview/i }).first();
    await tapWithLog(page, prevBtn, 'C6', t0, 'Check what it affects', 700, 1800);

    // Confirm block if a confirm button appears
    const confirmBtn = page.getByRole('button', { name: /Block and tell|Confirm|Block now|Yes, block|Block it/i }).first();
    if (await confirmBtn.isVisible().catch(() => false)) {
      await tapWithLog(page, confirmBtn, 'C6', t0, 'Confirm block', 700, 2200);
    }

    // Scroll to Audit log
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
    await page.waitForTimeout(3000);
    logEvent('C6', t0, 'end', 'C6 admin done');
    await saveVideo(page, 'C6_admin_block.webm');
    await ctx.close();

    // Phone student1 /alerts notice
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
    await sp.waitForTimeout(2800);
    await saveVideo(sp, 'C6_student_notice.webm');
    await pCtx.close();
  } catch (e) { console.error('C6 error:', e); }

  // =========================================================================
  // Save event timestamps
  // =========================================================================
  fs.writeFileSync(path.join(RAW, 'events.json'), JSON.stringify(events, null, 2));
  console.log('\nSaved events.json');

  // =========================================================================
  // CLEANUP: cancel every test booking & block we created so demo data stays clean!
  // =========================================================================
  console.log('\n--- Cleaning up test data ---');
  const afterS1 = (await apiGet(s1Token, '/bookings/me')).bookings || [];
  for (const b of afterS1) {
    const id = b.id || b._id;
    if (!initS1.has(id) && (b.status === 'confirmed' || b.status === 'waitlisted')) {
      const ok = await apiDelete(s1Token, `/bookings/${id}`);
      console.log('Cancel s1 booking', id, ok);
    }
  }
  const afterS2 = (await apiGet(s2Token, '/bookings/me')).bookings || [];
  for (const b of afterS2) {
    const id = b.id || b._id;
    if (!initS2.has(id) && (b.status === 'confirmed' || b.status === 'waitlisted')) {
      const ok = await apiDelete(s2Token, `/bookings/${id}`);
      console.log('Cancel s2 booking', id, ok);
    }
  }
  // Undo any block created on Court 2 with reason "Court resurfacing"
  const blocksData = await apiGet(adminToken, '/admin/blocks');
  for (const bl of (blocksData.blocks || blocksData.data || [])) {
    if (/resurfacing/i.test(bl.reason || '')) {
      const ok = await apiDelete(adminToken, `/admin/blocks/${bl.id || bl._id}`);
      console.log('Delete test block', bl.id || bl._id, ok);
    }
  }
  // Cancel any walk-in created for Rohan Mehta
  const staffDay = await apiGet(staffToken, `/admin/bookings?limit=100&date=${tomorrow}`);
  for (const b of (staffDay.bookings || [])) {
    if (/Rohan Mehta/i.test(b.userName || '') && b.status === 'confirmed') {
      const r = await apiPost(staffToken, `/admin/bookings/${b.id || b._id}/cancel`, { reason: 'Demo video cleanup' });
      console.log('Cancel walk-in', b.id || b._id, r.ok);
    }
  }

  await browser.close();
  console.log('ALL CAPTURES AND CLEANUP DONE!');
})().catch(e => { console.error(e); process.exit(1); });
