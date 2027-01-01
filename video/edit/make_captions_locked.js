const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const VOICE_DIR = '/Users/alshadh/slotwise-new/video/edit/voice';
const CAP_DIR = '/Users/alshadh/slotwise-new/video/edit/assets/captions';
const FONT_WOFF2 = '/Users/alshadh/slotwise/frontend/dist/assets/ibm-plex-sans-latin-600-normal-BzqTYLuK.woff2';

fs.rmSync(CAP_DIR, { recursive: true, force: true });
fs.mkdirSync(CAP_DIR, { recursive: true });

const voiceMeta = JSON.parse(fs.readFileSync(path.join(VOICE_DIR, 'durations.json'), 'utf8'));
const fontB64 = fs.readFileSync(FONT_WOFF2).toString('base64');

function splitChunks(text, maxChars = 42) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const cand = (cur + ' ' + w).trim();
    if (cand.length <= maxChars) cur = cand;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  const chunks = [];
  for (let i = 0; i < lines.length; i += 2) {
    const pair = lines.slice(i, i + 2);
    for (const ln of pair) {
      if (ln.length > maxChars) throw new Error(`Line > ${maxChars}: ${ln}`);
    }
    chunks.push(pair);
  }
  return chunks;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const manifest = {};

  for (const [vid, info] of Object.entries(voiceMeta)) {
    const chunks = splitChunks(info.text, 42);
    const dur = info.duration;
    const totalChars = chunks.reduce((a, p) => a + p.join(' ').length, 0);
    let tCursor = 0;
    const entries = [];

    for (let idx = 0; idx < chunks.length; idx++) {
      const pair = chunks[idx];
      const cChars = pair.join(' ').length;
      const cDur = dur * (cChars / Math.max(1, totalChars));
      const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  @font-face {
    font-family: 'IBM Plex Sans';
    font-weight: 600;
    font-style: normal;
    src: url(data:font/woff2;base64,${fontB64}) format('woff2');
  }
  html, body {
    margin: 0;
    padding: 0;
    width: 1920px;
    height: 1080px;
    background: transparent;
    overflow: hidden;
  }
  .wrap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 56px;
    display: flex;
    justify-content: center;
  }
  .bar {
    background: #0B0618;
    color: #FFFFFF;
    font-family: 'IBM Plex Sans', sans-serif;
    font-weight: 600;
    font-size: 36px;
    line-height: 1.32;
    padding: 14px 28px;
    text-align: center;
    white-space: pre-line;
  }
</style>
</head>
<body>
  <div class="wrap"><div class="bar">${pair.join('\n').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</div></div>
</body>
</html>`;
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const outPath = path.join(CAP_DIR, `${vid}_${idx}.png`);
      await page.screenshot({ path: outPath, omitBackground: true });
      entries.push({ png: outPath, start: +tCursor.toFixed(3), end: +(tCursor + cDur).toFixed(3), lines: pair });
      tCursor += cDur;
    }
    manifest[vid] = entries;
    console.log(`${vid}: ${chunks.length} IBM Plex Sans 36px #0B0618 caption bars`);
  }

  fs.writeFileSync(path.join(CAP_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await browser.close();
  console.log('Done! Saved locked captions manifest.json');
})().catch(e => { console.error(e); process.exit(1); });
