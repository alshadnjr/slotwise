// Flat device frames with a clear screen area.
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)); const { chromium } = createRequire(process.env.PW || here + '../../frontend/')('@playwright/test');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1700, height: 1800 } });
const shot = async (name, w, h, svg) => { await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="display:block">${svg}</svg>`); await p.screenshot({ path: `${here}out/${name}.png`, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } }); };
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
// Screen: 780 x 1688 at (34, 34). Square corners, so footage needs no mask.
await shot('O_phone_frame', 848, 1756, `<path fill-rule="evenodd" fill="#1a0f33" d="${rr(0, 0, 848, 1756, 64)} M34 34h780v1688h-780z"/><path d="${rr(5, 5, 838, 1746, 59)}" fill="none" stroke="#6c2bff" stroke-width="10"/><circle cx="424" cy="20" r="5" fill="#c6ff3d"/>`);
// Screen: 1600 x 900 at (14, 74).
await shot('O_browser_frame', 1628, 988, `<path fill-rule="evenodd" fill="#1a0f33" d="${rr(0, 0, 1628, 988, 28)} M14 74h1600v900h-1600z"/><g><rect x="32" y="26" width="24" height="24" rx="6" fill="#ff3d8b"/><rect x="66" y="26" width="24" height="24" rx="6" fill="#ffc83d"/><rect x="100" y="26" width="24" height="24" rx="6" fill="#c6ff3d"/><rect x="414" y="18" width="800" height="40" rx="20" fill="#0d0618"/></g>`);
await b.close();
