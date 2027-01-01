const { chromium } = require('playwright');

const LIVE = 'https://slotwise-chi-coral.vercel.app';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  console.log('--- / ---');
  await page.goto(LIVE, { waitUntil: 'networkidle' });
  console.log('Title:', await page.title());
  const landingHeight = await page.evaluate(() => document.body.scrollHeight);
  console.log('Landing scrollHeight:', landingHeight);

  console.log('--- /login ---');
  await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  const btns = await page.locator('button').allInnerTexts();
  console.log('Login buttons:', btns);

  console.log('--- /app ---');
  await page.goto(`${LIVE}/app`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const links = await page.locator('a[href^="/r/"]').evaluateAll(els => els.map(e => ({ href: e.getAttribute('href'), text: e.innerText.trim().slice(0, 80) })));
  console.log('Resources:', JSON.stringify(links, null, 2));

  // Sign in as student1 and check Badminton Court 1 slots
  await page.goto(`${LIVE}/login`, { waitUntil: 'networkidle' });
  const s1Btn = page.getByRole('button', { name: /student1/i }).first();
  if (await s1Btn.count() > 0) {
    await s1Btn.click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: /sign in|log in/i }).last().click();
    await page.waitForTimeout(2500);
    console.log('After student1 login URL:', page.url());
  }

  // Open first badminton court
  const bad = links.find(l => /badminton.*1/i.test(l.text)) || links[0];
  if (bad) {
    await page.goto(`${LIVE}${bad.href}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    console.log('Resource URL:', page.url());
    const slotBtns = await page.locator('button').allInnerTexts();
    console.log('Resource buttons (first 30):', slotBtns.slice(0, 30));
  }

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
