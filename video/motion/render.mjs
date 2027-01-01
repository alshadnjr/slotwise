// node render.mjs [clip ...]   Renders frame by frame, so timing is exact on any machine.
import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const { chromium } = createRequire(process.env.PW || here + '../../frontend/')('@playwright/test');
const labels = ['No login to browse', 'Two taps', 'Someone booked this first', 'Join waitlist', 'Check-in code', 'Logged for audit'];
const jobs = [...['M6_recap_end', 'M5_architecture', 'M3_problem', 'M4_race_proof', 'M1_cold_open', 'M2_title'].map((c) => ({ c, o: c })), { c: 'T_tile_wipe', o: 'T_tile_wipe' }, { c: 'T_tile_wipe', o: 'T_tile_wipe', alpha: 1 }, { c: 'O_tap_ripple', o: 'O_tap_ripple', alpha: 1 },
  ...labels.map((l) => ({ c: 'O_callout', o: 'O_callout_' + l.toLowerCase().replace(/\W+/g, '_'), alpha: 1, l }))].filter((j) => !process.argv[2] || process.argv.slice(2).some((a) => j.o.startsWith(a)));
mkdirSync(here + 'out', { recursive: true });
async function run({ c, o, alpha, l }) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => console.log(o, 'ERROR', e.message));
  await p.goto(`file://${here}film.html?clip=${c}${alpha ? '&alpha=1' : ''}${l ? '&label=' + encodeURIComponent(l) : ''}`); const { frames, size } = await p.evaluate(() => window.ready); const [w, h] = size;
  const out = `${here}out/${o}.${alpha ? 'mov' : 'mp4'}`;
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', alpha ? 'png' : 'mjpeg', '-i', '-', ...(alpha ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le'] : ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart']), '-r', '30', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let n = 0; n < frames; n++) { await p.evaluate((x) => window.seek(x), n); const s = await p.screenshot(alpha ? { type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } } : { type: 'jpeg', quality: 96 }); if (!ff.stdin.write(s)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close(); console.log('done', o, frames);
}
const queue = [...jobs]; await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await run(queue.shift()); }));
