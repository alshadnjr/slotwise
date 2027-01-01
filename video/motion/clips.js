/* Every time below is in frames at 30 fps. BEAT is one beat at 105 BPM. */
const BEAT = 30 * 60 / 105, f = (n) => n / 30, OUT = 'expo.out', IO = 'power2.inOut';
const q = new URLSearchParams(location.search), name = q.get('clip');
const stage = document.getElementById('stage'), cam = document.getElementById('cam');
const tl = gsap.timeline({ paused: true });
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const add = (css, html = '', cls = 'a', parent = cam) => {
  const e = document.createElement('div'); e.className = cls; e.innerHTML = html;
  Object.entries(css).forEach(([k, v]) => e.style.setProperty(k, typeof v === 'number' ? v + 'px' : v)); parent.append(e); return e;
};
const icon = (n, size) => `<span style="font-size:${size}px;display:block;line-height:0">${ICONS[n]}</span>`;
const push = (to, frames) => tl.fromTo(cam, { scale: 1 }, { scale: to, duration: f(frames), ease: 'none' }, 0);
/** Words rise out of a mask, 4 frames apart, and leave upward in 8 frames. */
function kinetic(text, css, at, out, { cls = 'd', gap = 4, accent = {} } = {}) {
  const e = add(css, text.split(' ').map((w) => `<span class="mask"><span style="${accent[w] ? 'color:' + accent[w] : ''}">${w}</span></span>`).join(' '), 'a ' + cls);
  const w = e.querySelectorAll('.mask>span');
  tl.fromTo(w, { yPercent: 125 }, { yPercent: 0, duration: f(16), ease: OUT, stagger: f(gap) }, f(at));
  if (out) tl.to(w, { yPercent: -125, duration: f(8), ease: 'power3.in' }, f(out));
  return e;
}
const center = (e) => { const r = e.offsetWidth; e.style.left = (1920 - r) / 2 + 'px'; return e; };
const kinds = ['free', 'booked', 'mine'];
const kindOf = (i) => (i % 7 === 3 ? 2 : (i * 5) % 3 === 1 ? 1 : 0);
const mark = (k, s) => (k === 0 ? icon('Plus', s) : k === 2 ? icon('Check', s) : '');
const GRID = { s: 148, g: 18, x: (1920 - 8 * 166 + 18) / 2, y: (1080 - 5 * 166 + 18) / 2 };
const gridTiles = () => Array.from({ length: 40 }, (_, i) => add(
  { left: GRID.x + (i % 8) * 166, top: GRID.y + Math.floor(i / 8) * 166, width: 148, height: 148 }, mark(kindOf(i), 64), 'tile ' + kinds[kindOf(i)]));

/** Small tiles fly in and build the wordmark, then the real letters take over. */
function wordmark(at, size, cy, source) {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 600; const x = c.getContext('2d');
  x.font = `${size}px D`; x.letterSpacing = `${-size * 0.035}px`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Slotwise', 960, 300);
  const px = x.getImageData(0, 0, 1920, 600).data, step = 17, pts = [];
  for (let py = 8; py < 600; py += step) for (let p = 8; p < 1920; p += step) if (px[(py * 1920 + p) * 4 + 3] > 120) pts.push([p, py - 300 + cy]);
  const host = add({ inset: '0' });
  pts.sort((a, b) => Math.hypot(b[0] - 960, b[1] - cy) - Math.hypot(a[0] - 960, a[1] - cy));
  pts.forEach(([p, py], i) => {
    const s = source(i, pts.length), t = add({ left: p - 7.5, top: py - 7.5, width: 15, height: 15, 'border-radius': '4px', background: s.c }, '', 'a', host);
    tl.fromTo(t, { x: s.x - p, y: s.y - py, rotation: s.r || 0, scale: s.s || 1, opacity: s.o ?? 1 }, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: f(26), ease: 'power3.inOut' }, f(at) + (i / pts.length) * 0.75);
    tl.to(t, { backgroundColor: '#c6ff3d', duration: f(8) }, f(at + 20) + (i / pts.length) * 0.75);
  });
  const word = document.createElement('canvas'); word.width = 1920; word.height = 600; const w = word.getContext('2d');
  w.font = x.font; w.letterSpacing = x.letterSpacing; w.textAlign = 'center'; w.textBaseline = 'middle'; w.fillStyle = '#c6ff3d'; w.fillText('Slotwise', 960, 300);
  word.style.cssText = `position:absolute;left:0;top:${cy - 300}px`; cam.append(word);
  tl.fromTo(word, { opacity: 0 }, { opacity: 1, duration: f(8), ease: 'none' }, f(at + 47)); tl.to(host, { opacity: 0, duration: f(5) }, f(at + 54));
  return word;
}
/** 16 x 9 tiles turn over the picture on the diagonal. */
function cover(at, stagger = 0.012, dur = 0.16) {
  const tone = ['#0d0618', '#0d0618', '#1a0f33', '#0d0618', '#6c2bff', '#0d0618', '#c6ff3d', '#0d0618', '#ff3d8b'];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 16; c++) {
    const e = add({ left: c * 120 - 1, top: r * 120 - 1, width: 122, height: 122, background: tone[(r * 5 + c * 7) % 9] }, '', 'a', stage);
    tl.fromTo(e, { rotationY: 90, scale: 0.6, transformPerspective: 600 }, { rotationY: 0, scale: 1, duration: dur, ease: 'power2.out' }, f(at) + (r + c) * stagger);
    tl.to(e, { backgroundColor: '#0d0618', duration: 0.2 }, f(at) + 23 * stagger + dur);
  }
}

const clips = {
  M1_cold_open: [270, () => {
    push(1.05, 180); tl.to(cam, { scale: 1, duration: f(40), ease: IO }, f(182));
    const chat = add({ inset: '0' });
    const list = [['Court 2 at 6?', 130, 190, -2, 0], ['taken', 620, 215, 2, 1], ['I said first!!', 960, 170, -1.5, 2], ['who has the 3D printer', 1190, 300, 2, 0], ['anyone?', 150, 345, 2.5, 1], ['bro I booked it yesterday', 430, 400, -2, 2], ['no you did not', 1240, 455, 1.5, 1],
      ['form link?', 190, 520, -3, 0], ['we are already on court', 560, 570, 2, 1], ['pls cancel yours', 1270, 620, -2, 0], ['who is in the seminar room', 120, 715, 1.5, 2], ['me', 960, 735, -3, 1], ['since when??', 1140, 790, 2, 0], ['ask the caretaker', 330, 865, -2, 1], ['he is not here', 900, 905, 1, 2]];
    const tone = ['#3a3350', '#5a22d6', '#4a4556'];
    const bubs = list.map(([t, x, y, r, c], i) => {
      const b = add({ left: x, top: y, background: tone[c], 'border-bottom-left-radius': i % 2 ? '38px' : '8px', 'border-bottom-right-radius': i % 2 ? '8px' : '38px' }, t, 'bub', chat);
      tl.fromTo(b, { scale: 0.8, y: 90, opacity: 0, rotation: 0 }, { scale: 1, y: 0, opacity: 1, rotation: r, duration: f(14), ease: 'back.out(1.8)' }, f(i * 3 + 1));
      tl.to(b, { y: -14 - (i % 4) * 8, duration: f(120), ease: 'none' }, f(i * 3 + 16)); return b;
    });
    const bar = add({ left: 96, top: 60 }, `<span class="d" style="font-size:60px">Sports group</span>`, 'a', chat);
    const badge = add({ left: 530, top: 56, background: 'var(--pulse)', color: 'var(--void)', padding: '6px 28px', 'border-radius': '60px', 'font-size': '50px' }, '3', 'a m', chat);
    const n = { v: 3 }; tl.to(n, { v: 104, duration: f(62), ease: 'power1.in', onUpdate() { badge.textContent = n.v >= 99 ? '99+' : Math.round(n.v); } }, f(4));
    tl.to(chat, { opacity: 0.13, duration: f(8) }, f(72));
    const big = { 'font-size': '236px', left: '120px' };
    kinetic('6 PM.', { ...big, top: '140px' }, 77, 180); kinetic('Court 2.', { ...big, top: '395px' }, 77 + BEAT, 181);
    kinetic('Who has it?', { ...big, top: '650px', color: 'var(--pulse)' }, 77 + 2 * BEAT, 182);
    const tiles = gridTiles();
    tiles.forEach((t, i) => {
      const [, x, y] = list[i % 15], gx = GRID.x + (i % 8) * 166, gy = GRID.y + Math.floor(i / 8) * 166, late = (i * 13 % 40) / 40 * 9;
      const sx = x + (i * 53) % 330 - gx, sy = y - gy;
      tl.fromTo(t, { opacity: 0 }, { opacity: 1, duration: f(2) }, f(189 + late * 0.5));
      tl.fromTo(t, { x: sx, y: sy, rotation: 0, scale: 0.3 }, { x: sx * 0.75 + (rnd() - 0.5) * 300, y: sy + 190 + rnd() * 240, rotation: (rnd() - 0.5) * 300, scale: 0.75, duration: f(28), ease: 'power1.in' }, f(189 + late * 0.5));
      tl.to(t, { x: 0, y: 0, rotation: 0, scale: 1, duration: f(28 - late), ease: 'power4.in' }, f(227 + late));
    });
    tl.to(tiles, { scale: 1.07, duration: f(3), ease: 'power2.out' }, f(255)); tl.to(tiles, { scale: 1, duration: f(8), ease: OUT }, f(258));
    tl.to(chat, { opacity: 0, duration: f(6) }, f(190));
    const slab = add({ left: 0, top: -700, width: 760, height: 2500, background: 'var(--volt)' });
    tl.fromTo(slab, { x: -1900, rotation: 24 }, { x: 2900, rotation: 24, duration: f(30), ease: 'power2.inOut' }, f(178));
  }],
  M2_title: [210, () => {
    push(1.08, 210);
    const t = gridTiles(); tl.to(t, { scale: 0, opacity: 0, duration: f(12), ease: 'power2.in', stagger: { each: 0.02, from: 'edges', grid: [5, 8] } }, f(4));
    const cols = ['#c6ff3d', '#6c2bff', '#00d9c0'];
    const word = wordmark(4, 380, 430, (i, n) => { const g = i % 40, k = Math.floor(i / 40); return { x: GRID.x + (g % 8) * 166 + 24 + (k % 4) * 34, y: GRID.y + Math.floor(g / 8) * 166 + 24 + (Math.floor(k / 4) % 4) * 34, c: cols[kindOf(g)], s: 2.1, o: 0 }; });
    const tag = center(kinetic('Book the court. Not the argument.', { top: '700px', 'font-size': '104px' }, 72, 192, { accent: { 'argument.': '#ff3d8b' } }));
    const line = add({ left: 0, top: 838, width: 420, height: 14, background: 'var(--pulse)', 'border-radius': '9px', 'transform-origin': '0 0' });
    line.style.left = tag.offsetLeft + tag.offsetWidth - 440 + 'px';
    tl.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: f(14), ease: OUT }, f(108)); tl.to(line, { scaleX: 0, transformOrigin: '100% 0', duration: f(8) }, f(190));
    tl.to(word, { y: -700, duration: f(12), ease: 'power3.in' }, f(192));
  }],
  M3_problem: [300, () => {
    push(1.05, 300);
    [['Two people, one slot', 'UsersThree', '--coral', 0, 0, -1100, 0], ['Booked, never came', 'ClockCountdown', '--sun', 960, 0, 0, -700], ["Nobody knows what's free", 'Question', '--electric', 0, 540, 0, 700], ["Staff can't override", 'Prohibit', '--pulse', 960, 540, 1100, 0]].forEach(([t, ic, c, x, y, dx, dy], i) => {
      const light = c === '--electric', at = 4 + i * 2 * BEAT;
      const card = add({ left: x, top: y, width: 962, height: 542, background: `var(${c})`, color: light ? '#fff' : 'var(--void)' });
      tl.fromTo(card, { x: dx, y: dy, rotation: i % 2 ? 7 : -7 }, { x: 0, y: 0, rotation: 0, duration: f(13), ease: 'power4.out' }, f(at));
      const ic1 = add({ right: '70px', top: '92px' }, icon(ic, 190), 'a', card); tl.fromTo(ic1, { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: f(18), ease: 'back.out(1.7)' }, f(at + 5));
      tl.to(ic1, { rotation: i % 2 ? 9 : -9, duration: f(200), ease: 'none' }, f(at + 24));
      add({ left: 76, top: 108, 'font-size': '64px' }, '0' + (i + 1), 'a m', card);
      const e = kinetic(t, { left: '72px', bottom: '160px', 'font-size': i === 2 ? '68px' : '86px' }, at + 7, 0); card.append(e);
      tl.to(card, { y: i < 2 ? -88 : 88, duration: f(14), ease: OUT }, f(4 + 9 * BEAT));
    });
    const band = add({ left: -60, top: 452, width: 2040, height: 176, background: 'var(--void)' }); tl.fromTo(band, { scaleX: 0 }, { scaleX: 1, duration: f(14), ease: OUT }, f(4 + 9 * BEAT));
    [['Students', 'Student', '--volt', 190], ['Caretakers', 'Key', '--aqua', 720], ['Lab staff', 'Flask', '--haze', 1300]].forEach(([t, ic, c, x], i) => {
      const chip = add({ left: x, top: 484, height: 112, padding: '0 50px 0 36px', background: `var(${c})`, color: 'var(--void)', 'border-radius': '60px', display: 'flex', 'align-items': 'center', gap: '22px', 'font-size': '60px' }, icon(ic, 66) + t, 'a s');
      tl.fromTo(chip, { y: 90, scale: 0.5, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: f(14), ease: 'back.out(1.8)' }, f(4 + (9.5 + i) * BEAT));
    });
    cover(4 + 15 * BEAT, 0.015, 0.2);
  }],
  M4_race_proof: [300, () => {
    push(1.05, 300); const N = NUMBERS.race, S = 300, cx = 960, cy = 430;
    const rest = Array.from({ length: N.refused }, (_, i) => [1352 + (i % 7) * 66, 210 + Math.floor(i / 7) * 66]);
    const slot = add({ left: cx - S / 2, top: cy - S / 2, width: S, height: S, 'border-radius': '36px', border: '8px dashed #fff' });
    tl.fromTo(slot, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: f(14), ease: 'back.out(1.6)' }, f(2));
    kinetic('court-1 / 6:00 PM', { left: '0', top: '640px', 'font-size': '62px', width: '1920px', 'text-align': 'center' }, 8, 0, { cls: 'm' });
    for (let i = 0; i < N.refused; i++) {
      const a = (i * 2.4) % 6.283, [rx, ry] = rest[i], t = add({ left: rx, top: ry, width: 56, height: 56, 'border-radius': '13px' }, '', 'tile free');
      const sx = 260 + rnd() * 1400 - rx, sy = -120 - rnd() * 400 - ry, hx = cx + Math.cos(a) * 175 - 28 - rx, hy = cy + Math.sin(a) * 175 - 28 - ry, at = 32 + rnd() * 34;
      tl.fromTo(t, { x: sx, y: sy, rotation: rnd() * 360, scale: 1.5 }, { x: hx, y: hy, rotation: 0, scale: 1.3, duration: f(19), ease: 'power2.in' }, f(at));
      tl.to(t, { backgroundColor: '#ff5a4e', duration: f(1) }, f(at + 19));
      tl.to(t, { x: hx + Math.cos(a) * (190 + rnd() * 240), rotation: (rnd() - 0.5) * 500, duration: f(22), ease: 'power2.out' }, f(at + 19));
      tl.to(t, { y: hy + Math.sin(a) * 150 - 90 - rnd() * 120, duration: f(22), ease: 'power3.out' }, f(at + 19));
      tl.to(t, { backgroundColor: '#6f6880', duration: f(14) }, f(at + 30));
      tl.to(t, { x: 0, y: 0, rotation: 0, scale: 1, duration: f(24), ease: 'power3.inOut' }, f(122 + (i % 7) * 2 + Math.floor(i / 7)));
    }
    const win = add({ left: cx - S / 2, top: cy - S / 2, width: S, height: S, 'border-radius': '36px' }, icon('Check', 190), 'tile free');
    tl.fromTo(win, { y: -900, rotation: -120, scale: 0.35 }, { y: 0, rotation: 0, scale: 1, duration: f(22), ease: 'power3.in' }, f(30));
    tl.to(win, { scale: 1.12, duration: f(4), ease: 'power2.out' }, f(52)); tl.to(win, { scale: 1, duration: f(12), ease: OUT }, f(56));
    [0, 1].forEach((i) => { const r = add({ left: cx - S / 2, top: cy - S / 2, width: S, height: S, 'border-radius': '36px', border: '10px solid var(--volt)' }); tl.fromTo(r, { scale: 1, opacity: 0 }, { scale: 1.02, opacity: 1, duration: f(1) }, f(52 + i * 6)); tl.to(r, { scale: 2.1, opacity: 0, duration: f(26), ease: OUT }, f(53 + i * 6)); });
    const num = (v, word, css, col, at) => {
      const e = add({ ...css, color: col }, '<span class="m" style="font-size:330px;line-height:.9;letter-spacing:-.07em;display:block">0</span>'), w = add({ ...css, top: '690px', color: col, 'font-size': '110px' }, word, 'a d');
      const o = { v: 0 }; tl.to(o, { v, duration: f(v > 1 ? 50 : 4), ease: 'power2.out', onUpdate() { e.firstChild.textContent = Math.round(o.v); } }, f(at));
      tl.fromTo([e, w], { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: f(14), ease: OUT }, f(at - 2)); return e;
    };
    num(N.booked, 'booked', { left: '150px', top: '340px' }, '#c6ff3d', 84);
    const no = num(N.refused, 'refused', { left: '1352px', top: '690px' }, '#fff', 128); no.firstChild.style.cssText += ';font-size:110px;line-height:.98'; no.nextSibling.style.left = '1490px'; no.nextSibling.style.fontSize = '94px'; no.nextSibling.style.top = '702px';
    const cap = kinetic(`${N.requests} requests. Same slot. Same second.`, { left: '0', width: '1920px', 'text-align': 'center', top: '850px', 'font-size': '88px' }, 176, 0); void cap;
    const src = add({ left: 0, width: 1920, 'text-align': 'center', top: 968, 'font-size': '34px', color: 'var(--haze)' }, 'Numbers from a real run on the live server', 'a m'); tl.fromTo(src, { opacity: 0 }, { opacity: 1, duration: f(12) }, f(206));
  }],
  M5_architecture: [420, () => {
    push(1.04, 420);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 1920 1080'); svg.style.cssText = 'position:absolute;inset:0;width:1920px;height:1080px'; cam.append(svg);
    const path = (d, col, at, dur, w = 10) => { const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); svg.append(p); const L = p.getTotalLength(); p.style.strokeDasharray = L; tl.fromTo(p, { strokeDashoffset: L, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: f(dur), ease: IO }, f(at)); return p; };
    const world = add({ inset: '0' });
    [['React app', 'Vercel', 'Browser', '--electric', '#fff', 110, -1], ['Express API', 'Render', 'Lightning', '--pulse', '#0d0618', 710, 0], ['MongoDB', 'Atlas', 'Database', '--aqua', '#0d0618', 1310, 1]].forEach(([t, h, ic, c, col, x, dir], i) => {
      const n = add({ left: x, top: 130, width: 500, height: 340, background: `var(${c})`, color: col, 'border-radius': '36px', padding: '38px 42px' }, icon(ic, 120) + `<div class="d" style="font-size:72px;margin-top:24px">${t}</div><div class="m" style="font-size:40px;margin-top:12px">${h}</div>`, 'a', world);
      tl.fromTo(n, { y: -1000, rotation: dir * 9 || 5 }, { y: 0, rotation: 0, duration: f(18), ease: 'power4.out' }, f(4 + i * 1.5 * BEAT));
    });
    tl.fromTo([world, svg], { y: 240 }, { y: 0, duration: f(16), ease: IO }, f(68));
    path('M612 300 H708', '#fff', 36, 12); path('M1212 300 H1308', '#fff', 58, 12);
    // Two bookings race to one slot.
    const lane = (y, label, col) => { const t = add({ left: 130, top: y, width: 150, height: 110, 'border-radius': '24px', background: col, color: 'var(--void)', 'font-size': '64px' }, label, 'tile m', world); tl.fromTo(t, { scale: 0 }, { scale: 1, duration: f(12), ease: 'back.out(2)' }, f(84)); return t; };
    const slot = add({ left: 1440, top: 560, width: 240, height: 240, 'border-radius': '32px', border: '8px dashed #fff' }, '', 'a', world); tl.fromTo(slot, { scale: 0 }, { scale: 1, duration: f(14), ease: 'back.out(1.6)' }, f(78));
    const A = lane(556, 'A', '#c6ff3d'), B = lane(700, 'B', '#ffc83d');
    path('M310 611 H1400', '#4a4556', 88, 20, 6); path('M310 755 H1400', '#4a4556', 88, 20, 6);
    tl.to(A, { x: 1260, duration: f(34), ease: 'power2.in' }, f(108)); tl.to(B, { x: 1130, duration: f(37), ease: 'power2.in' }, f(108));
    const won = add({ left: 1440, top: 560, width: 240, height: 240, 'border-radius': '32px' }, icon('Check', 150), 'tile free', world); tl.fromTo(won, { scale: 0 }, { scale: 1, duration: f(14), ease: 'back.out(1.8)' }, f(141)); tl.to(A, { opacity: 0, scale: 0.4, duration: f(4) }, f(141));
    const lock = add({ left: 1640, top: 500, width: 120, height: 120, 'border-radius': '60px', background: '#fff' }, icon('LockKey', 72), 'tile', world); tl.fromTo(lock, { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: f(12), ease: 'back.out(2)' }, f(143));
    tl.to(B, { x: 760, rotation: -380, backgroundColor: '#ff5a4e', duration: f(24), ease: OUT }, f(146));
    const no = add({ left: 1060, top: 838, background: 'var(--coral)', color: 'var(--void)', padding: '12px 32px', 'border-radius': '60px', 'font-size': '50px' }, '409 duplicate key', 'a m', world); tl.fromTo(no, { scale: 0.5, opacity: 0, y: -60 }, { scale: 1, opacity: 1, y: 0, duration: f(12), ease: 'back.out(1.8)' }, f(150));
    const why = kinetic('The database decides. One slot, one owner.', { left: '110px', top: '940px', 'font-size': '66px' }, 158, 212); void why;
    // The sweep hands a missed slot on.
    tl.to([B, no], { opacity: 0, duration: f(8) }, f(208));
    path('M960 480 C960 660 1130 690 1400 690', '#ffc83d', 214, 20, 12);
    const wheel = add({ left: 890, top: 560, width: 140, height: 140, 'border-radius': '70px', background: 'var(--sun)' }, icon('ArrowsClockwise', 92), 'tile', world); tl.fromTo(wheel, { scale: 0 }, { scale: 1, duration: f(12), ease: 'back.out(2)' }, f(212)); tl.to(wheel, { rotation: 720, duration: f(100), ease: 'none' }, f(214));
    const sw = add({ left: 868, top: 724, 'font-size': '60px', color: 'var(--sun)' }, 'sweep', 'a m', world); tl.fromTo(sw, { opacity: 0 }, { opacity: 1, duration: f(8) }, f(218));
    tl.to(won, { rotationY: 360, backgroundColor: '#ffc83d', duration: f(16), ease: IO }, f(236)); tl.to(lock, { scale: 0, duration: f(8) }, f(232));
    kinetic('No-show? The next person gets it.', { left: '110px', top: '940px', 'font-size': '66px', color: 'var(--sun)' }, 228, 296);
    const wl = add({ left: 1330, top: 838, background: 'var(--sun)', color: 'var(--void)', padding: '12px 32px', 'border-radius': '60px', 'font-size': '50px' }, 'waitlist offer sent', 'a s', world); tl.fromTo(wl, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: f(12), ease: 'back.out(1.8)' }, f(246));
    tl.to([world, svg], { scale: 0.8, y: -900, opacity: 0, duration: f(16), ease: 'power3.in' }, f(298));
    const st = NUMBERS.stats, w = 1728 / Math.max(st.length, 1);
    st.forEach(([v, label, c, suffix], i) => {
      const e = add({ left: 96 + i * w, top: 120, width: w - 24, height: 840, background: `var(${c})`, color: 'var(--void)', 'border-radius': '48px', padding: '60px' }, `<div class="m" style="font-size:${w > 700 ? 380 : 260}px;letter-spacing:-.07em;line-height:1">0</div><div class="d" style="position:absolute;bottom:64px;font-size:66px;white-space:normal;max-width:${w - 150}px">${label}</div>`);
      tl.fromTo(e, { y: 1100, rotation: i % 2 ? 6 : -6 }, { y: 0, rotation: 0, duration: f(18), ease: 'power4.out' }, f(310 + i * BEAT / 2));
      const o = { v: 0 }; tl.to(o, { v, duration: f(34), ease: 'power2.out', onUpdate() { e.firstChild.textContent = Math.round(o.v) + (suffix || ''); } }, f(316 + i * BEAT / 2));
    });
  }],
  M6_recap_end: [420, () => {
    push(1.05, 375);
    const list = [['Real campus problem', '--volt', 8], ['Live and working end to end', '--aqua', 8], ['Double bookings, no-shows and overrides handled', '--sun', 8], ['Built for phones', '--pulse', 8]];
    list.forEach(([t, c], i) => {
      const at = 4 + i * 2 * BEAT, y = 130 + i * 212;
      const bar = add({ left: 96, top: y, width: 1728, height: 184, background: `var(${c})`, color: 'var(--void)', 'border-radius': '36px', overflow: 'hidden' });
      const ck = add({ left: 30, top: 27, width: 130, height: 130, 'border-radius': '28px', background: 'var(--void)', color: 'var(--volt)' }, icon('Check', 86), 'tile', bar);
      tl.fromTo(bar, { x: i % 2 ? 1950 : -1950 }, { x: 0, duration: f(15), ease: 'power4.out' }, f(at)); tl.fromTo(ck, { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: f(12), ease: 'back.out(2)' }, f(at + 9));
      const e = kinetic(t, { left: '200px', top: i === 2 ? '62px' : '44px', 'font-size': i === 2 ? '58px' : '92px' }, at + 6, 0, { gap: 2 }); bar.append(e);
      tl.to(bar, { x: i % 2 ? -1950 : 1950, duration: f(12), ease: 'power3.in' }, f(172 + i * 2));
    });
    const url = 'slotwise-chi-coral.vercel.app', u = center(add({ top: 470, 'font-size': '92px', color: 'var(--volt)', width: url.length * 55.2 + 40 }, '', 'a m')), o = { n: 0 };
    tl.to(o, { n: url.length, duration: f(32), ease: 'none', onUpdate() { u.textContent = url.slice(0, Math.round(o.n)) + (o.n < url.length ? '_' : ''); } }, f(188));
    const open = kinetic('Open it now.', { left: '0', width: '1920px', 'text-align': 'center', top: '300px', 'font-size': '120px' }, 186, 268); void open; tl.to(u, { y: -40, opacity: 0, duration: f(8), ease: 'power3.in' }, f(268));
    const cols = ['#c6ff3d', '#6c2bff', '#00d9c0', '#ff3d8b'];
    wordmark(270, 300, 250, (i) => { const a = i * 2.4, r = 1250 + (i % 5) * 60; return { x: 960 + Math.cos(a) * r, y: 540 + Math.sin(a) * r, c: cols[i % 4], r: 180, s: 3 }; });
    [['Team Perfectionists', 'd', 84, 440, '#ff3d8b'], ['Adhitya Sreenivas S, Team Leader', 's', 54, 560], ['Alshadh S', 's', 54, 636], ['Jain University', 's', 54, 712], ['Dev Duel, Elan & nVision 2027, IIT Hyderabad', 's', 46, 812, '#e9e3f5'], ['Built with Claude Code, Google Antigravity and OpenCode', 'm', 34, 946, '#e9e3f5']].forEach(([t, cls, s, y, col], i) => {
      const e = add({ left: 0, width: 1920, 'text-align': 'center', top: y, 'font-size': s + 'px', color: col || '#fff' }, t, 'a ' + cls); tl.fromTo(e, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: f(12), ease: OUT }, f(318 + i * 9));
    });
  }],
  T_tile_wipe: [21, () => {
    const tone = ['#0d0618', '#6c2bff', '#0d0618', '#1a0f33', '#c6ff3d', '#0d0618', '#ff3d8b', '#1a0f33', '#00d9c0'];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 16; c++) { const e = add({ left: c * 120 - 1, top: r * 120 - 1, width: 122, height: 122, background: tone[(r * 5 + c * 7) % 9] }), d = (r + c) * 0.012;
      tl.fromTo(e, { scaleX: 0 }, { scaleX: 1, duration: 0.045, ease: 'power2.out' }, d); tl.to(e, { scaleX: 0, duration: 0.05, ease: 'power2.in' }, 0.325 + d); }
  }],
  O_tap_ripple: [14, () => { const r = add({ left: 64, top: 64, width: 128, height: 128, 'border-radius': '64px', border: '10px solid var(--volt)' }); tl.fromTo(r, { scale: 0, opacity: 1 }, { scale: 1, duration: f(13), ease: OUT }, 0); tl.to(r, { opacity: 0, duration: f(5) }, f(8)); }, [256, 256]],
  O_callout: [60, () => {
    const dot = add({ left: 20, top: 88, width: 24, height: 24, 'border-radius': '12px', background: 'var(--volt)' }); tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: f(5) }, 0);
    const l = add({ left: 32, top: 96, width: 200, height: 8, background: 'var(--volt)', 'border-radius': '4px', 'transform-origin': '0 0' }); tl.fromTo(l, { scaleX: 0 }, { scaleX: 1, duration: f(12), ease: OUT }, 0);
    const p = add({ left: 232, top: 44, height: 112, 'line-height': '112px', padding: '0 48px', background: 'var(--volt)', color: 'var(--void)', 'border-radius': '56px', 'font-size': '56px' }, q.get('label'), 'a s'); tl.fromTo(p, { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: f(10), ease: OUT }, f(10));
  }, [1120, 200]],
};
window.ready = document.fonts.load('40px D').then(() => Promise.all([document.fonts.load('40px S'), document.fonts.load('40px M')])).then(() => {
  const [frames, build, size] = clips[name]; if (!q.get('alpha')) stage.style.background = '#0d0618'; build(); tl.seek(0.0001); return { frames, size: size || [1920, 1080] };
});
window.seek = (n) => { tl.seek(Math.max(n / 30, 0.0001), false); };
