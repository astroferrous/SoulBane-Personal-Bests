'use strict';
// The alcoves for raids, waves and the Hall of Fame podium: original pixel art, drawn small on a canvas and shown at exactly 3x, so every pixel
// stays square. The wall is as wide as its card. The torches flicker on the 0.6 second game tick.

const SCALE = 3, ALCOVE_H = 92;
const alcoves = new Set();

const wikiImage = name => 'https://oldschool.runescape.wiki/images/' + encodeURIComponent(name.replace(/ /g, '_')).replace(/%2C/g, ',') + '.png';

function mix(a, b, t) {
  const rgb = hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, k) => Math.round(v + (y[k] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('');
}
// A fixed "random" number from 0 to 1 for each spot, so the stones look the same on every redraw.
const grain = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// Returns an element with the raid's alcove in it. It redraws itself when its width changes.
function alcove(raid, lit) {
  const canvas = document.createElement('canvas');
  canvas.className = 'alcove';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', raid.item + ' on a plinth');
  const item = new Image();
  const scene = { canvas, raid, lit, item, ready: false };
  if (!raid.cup) {
    item.onload = () => { scene.ready = true; paint(scene); };
    item.src = wikiImage(raid.item);
  }
  scene.watcher = new ResizeObserver(() => paint(scene));
  const holder = document.createElement('div');
  holder.className = 'alcove-holder';
  holder.append(canvas);
  scene.watcher.observe(holder);
  scene.holder = holder;
  alcoves.add(scene);
  return holder;
}

let tick = 0;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  setInterval(() => { tick ^= 1; if (!document.hidden) alcoves.forEach(paint); }, 600);
}
function clearAlcoves() {
  alcoves.forEach(scene => scene.watcher.disconnect());
  alcoves.clear();
}

// A trophy cup in one metal, standing on y.
function cup(box, cx, y, metal) {
  const hi = mix(metal, '#ffffff', .55), lo = mix(metal, '#000000', .35), edge = mix(metal, '#000000', .7);
  const row = (top, half, height) => {
    box(cx - half - 1, y + top, half * 2 + 2, height, edge);
    box(cx - half, y + top, half * 2, height, metal);
    box(cx - half + 1, y + top, 2, height, hi);
    box(cx + Math.ceil(half / 2), y + top, half - Math.ceil(half / 2), height, lo);
  };
  for (const side of [-1, 1]) {   // handles
    const x = d => (side < 0 ? cx - d - 2 : cx + d);
    box(x(9), y - 25, 2, 2, lo); box(x(11), y - 24, 2, 6, side < 0 ? hi : lo); box(x(9), y - 18, 2, 2, lo); box(x(7), y - 16, 2, 2, lo);
  }
  row(-28, 10, 3); row(-25, 8, 8); row(-17, 7, 2); row(-15, 5, 2); row(-13, 3, 2);
  row(-11, 2, 4); row(-7, 4, 2); row(-5, 7, 5);
  box(cx - 10, y - 29, 20, 1, edge); box(cx - 9, y - 28, 18, 1, hi); box(cx - 7, y - 5, 14, 1, hi);
}

function paint({ canvas, raid, lit, item, ready, holder }) {
  const W = Math.ceil(holder.clientWidth / SCALE);
  if (!W) return;
  if (canvas.width !== W || canvas.height !== ALCOVE_H) {
    canvas.width = W; canvas.height = ALCOVE_H;
    canvas.style.width = W * SCALE + 'px'; canvas.style.height = ALCOVE_H * SCALE + 'px';
  }
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const cx = Math.floor(W / 2), floor = 74, glow = raid.color;
  const torches = [cx - 38, cx + 37];

  // Wall: staggered bricks, lighter near the torches.
  const light = (x, y) => lit ? Math.max(...torches.map(t => 1 - Math.hypot(x - t, (y - 30) * 1.1) / 42), 0) : 0;
  for (let row = 0, y = 0; y < floor; row++, y += 8) {
    for (let x = (row % 2 ? -8 : 0) - 16 + (cx % 16); x < W; x += 16) {
      const n = grain((x - cx) / 8, row);
      const base = mix(mix('#2c2823', '#3a342c', n), '#8a6238', Math.round(light(x + 8, y + 4) * 5) / 9);
      box(x, y, 15, 7, base);
      box(x, y, 15, 1, mix(base, '#ffffff', .1));
      box(x, y + 6, 15, 1, mix(base, '#000000', .25));
      box(x + 15, y, 1, 8, '#191612'); box(x, y + 7, 16, 1, '#191612');
      if (n > .8) box(x + 4, y + 3, 2, 1, '#1f1b17');
    }
  }

  // Floor: flagstones.
  for (let x = cx % 20 - 20; x < W; x += 20) {
    const c = mix('#4a4238', '#5a5043', grain(x - cx, 9));
    box(x, floor, 19, 9, c); box(x, floor, 19, 1, mix(c, '#ffffff', .15)); box(x + 19, floor, 1, 9, '#1c1813');
    const c2 = mix('#3e372e', '#4c4439', grain(x - cx, 12));
    box(x - 10, floor + 10, 19, 8, c2); box(x + 9, floor + 10, 1, 8, '#1c1813');
  }
  box(0, floor + 9, W, 1, '#1c1813'); box(0, floor - 1, W, 1, '#12100d');

  // Arch: a stone border, then the raid's light in bands.
  const half = y => (y < 30 ? Math.floor(Math.sqrt(Math.max(0, 24 * 24 - (30 - y) ** 2))) : 24);
  for (let y = 6; y < floor; y++) {
    const w = half(y);
    if (!w) continue;
    const out = y < 30 ? Math.floor(Math.sqrt(Math.max(0, 29 * 29 - (30 - y) ** 2))) : 29;
    box(cx - out, y, out * 2, 1, '#766a57');
    box(cx - out, y, 1, 1, '#a39679'); box(cx + out - 1, y, 1, 1, '#4a4236');
    if (y >= 30 && (y - 30) % 11 === 10) { box(cx - out, y, out - w, 1, '#3b342a'); box(cx + w, y, out - w, 1, '#3b342a'); }
    box(cx - w, y, w * 2, 1, '#0d0c0b');
    for (let x = cx - w; x < cx + w; x++) {
      const d = Math.hypot(x - cx, (y - 38) * .85);
      const band = d < 10 ? .62 : d < 16 ? .44 : d < 21 ? .28 : d < 26 ? .16 : .07;
      const dither = (x + y) % 2 && [10, 16, 21, 26].some(edge => d >= edge - 1.5 && d < edge) ? -.08 : 0;
      box(x, y, 1, 1, mix('#0d0c0b', glow, (band + dither) * (lit ? 1 : .35)));
    }
    box(cx - w, y, 2, 1, '#0a0908');
  }
  box(cx - 5, 1, 10, 7, '#8d8068'); box(cx - 5, 1, 10, 1, '#b8aa8a'); box(cx - 3, 3, 6, 3, glow); box(cx - 3, 3, 6, 1, mix(glow, '#ffffff', .4));

  // Plinth: a stone column with a band in the raid's color.
  box(cx - 18, 80, 36, 6, '#14110e');
  box(cx - 17, 77, 34, 6, '#6b6152'); box(cx - 17, 77, 34, 1, '#978a73'); box(cx + 11, 78, 6, 5, '#4f473b');
  box(cx - 13, 63, 26, 14, '#5d5446'); box(cx - 13, 63, 4, 14, '#7d7260'); box(cx + 7, 63, 6, 14, '#453e33');
  box(cx - 13, 67, 26, 5, mix(glow, '#000000', .25)); box(cx - 13, 67, 4, 5, glow); box(cx + 7, 67, 6, 5, mix(glow, '#000000', .5));
  box(cx - 16, 58, 32, 5, '#857963'); box(cx - 16, 58, 32, 1, '#b8aa8a'); box(cx + 10, 59, 6, 4, '#5f5647'); box(cx - 16, 62, 32, 1, '#3b342a');

  // What stands on it: a cup, or the item at its own pixel size.
  if (raid.cup) cup(box, cx, 58, glow);
  if (ready) {
    g.globalAlpha = lit ? 1 : .45;
    g.drawImage(item, cx - Math.round(item.naturalWidth / 2), 58 - item.naturalHeight, item.naturalWidth, item.naturalHeight);
    g.globalAlpha = 1;
  }

  // Torches.
  for (const [k, x] of torches.entries()) {
    box(x - 1, 34, 3, 12, '#4a2f17'); box(x - 1, 34, 1, 12, '#6e4824'); box(x - 3, 38, 7, 2, '#2b2b2e'); box(x - 2, 32, 5, 3, '#2b2b2e');
    if (!lit) continue;
    const f = tick ^ k;
    box(x - 2, 26, 5, 6, '#e8581a'); box(x - 1 + (f ? 1 : 0), 22, 2, 4, '#e8581a');
    box(x - 1, 27, 3, 5, '#ffb326'); box(x + (f ? 0 : -1), 25, 2, 2, '#ffb326'); box(x, 29, 1, 3, '#fff3b0');
  }
}
