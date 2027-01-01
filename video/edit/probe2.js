const { chromium } = require('playwright');
const LIVE = 'https://slotwise-chi-coral.vercel.app';

(async () => {
  const browser = await chromium.launch({ headless: true });

  // Student probe on Sat Jan 2
  const sCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const sp = await sCtx.newPage();
  await sp.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  await sp.getByRole('button', { name: /^Student$/i }).click();
  await sp.waitForTimeout(300);
  await sp.getByRole('button', { name: /Sign in/i }).last().click();
  await sp.waitForTimeout(2000);
  console.log('Student URL after login:', sp.url());
  await sp.goto(`${LIVE}/r/6b37de9d1e38f49d0fd4661b`, { waitUntil: 'networkidle' });
  await sp.waitForTimeout(1000);
  await sp.getByRole('button', { name: /Sat/i }).first().click();
  await sp.waitForTimeout(1200);
  const satBtns = await sp.locator('button').allInnerTexts();
  console.log('Sat Jan 2 buttons:', satBtns.slice(0, 26));
  await sp.goto(`${LIVE}/me`, { waitUntil: 'networkidle' });
  await sp.waitForTimeout(1200);
  console.log('Me text:', (await sp.innerText('body')).slice(0, 500));

  // Staff probe
  const stCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const stp = await stCtx.newPage();
  await stp.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  await stp.getByRole('button', { name: /^Staff$/i }).click();
  await stp.waitForTimeout(300);
  await stp.getByRole('button', { name: /Sign in/i }).last().click();
  await stp.waitForTimeout(2000);
  await stp.goto(`${LIVE}/staff`, { waitUntil: 'networkidle' });
  await stp.waitForTimeout(1200);
  console.log('--- STAFF ---');
  console.log('Staff URL:', stp.url());
  console.log('Staff buttons:', (await stp.locator('button').allInnerTexts()).slice(0, 25));
  console.log('Staff text:', (await stp.innerText('body')).slice(0, 500));

  // Admin probe
  const aCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ap = await aCtx.newPage();
  await ap.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  await ap.getByRole('button', { name: /^Admin$/i }).click();
  await ap.waitForTimeout(300);
  await ap.getByRole('button', { name: /Sign in/i }).last().click();
  await ap.waitForTimeout(2000);
  await ap.goto(`${LIVE}/admin`, { waitUntil: 'networkidle' });
  await ap.waitForTimeout(1200);
  console.log('--- ADMIN ---');
  console.log('Admin URL:', ap.url());
  console.log('Admin buttons:', (await ap.locator('button').allInnerTexts()).slice(0, 25));
  console.log('Admin text:', (await ap.innerText('body')).slice(0, 500));

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
