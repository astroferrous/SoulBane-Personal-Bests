'use strict';
// The page background: an original pixel-art graveyard at night, with souls drifting through it. It's drawn small on a
// canvas behind the page and shown at 4x. The scene is drawn once for each window size; only the souls move.
{
  const PIXEL = 4;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];   // the dither pattern for shading and glows
  const threshold = (x, y) => (BAYER[((y % 4 + 4) % 4) * 4 + (x % 4 + 4) % 4] + .5) / 16;
  // A repeatable "random" sequence, so the scene looks the same on every visit.
  const random = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const canvas = document.createElement('canvas'), still = document.createElement('canvas');
  canvas.id = 'background';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const g = canvas.getContext('2d'), s = still.getContext('2d');
  let W = 0, H = 0, souls = [], step = 0;

  const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function sky(colors, value) {
    const image = s.createImageData(W, H);
    const rgb = colors.map(hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = Math.max(0, Math.min(.9999, value(x, y))) * (rgb.length - 1), k = Math.floor(v);
      image.data.set([...rgb[v - k > threshold(x, y) ? k + 1 : k], 255], (y * W + x) * 4);
    }
    s.putImageData(image, 0, 0);
  }

  function glow(c, x, y, r, color, strength) {
    c.fillStyle = color;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = 1 - Math.hypot(i, j) / r, px = Math.round(x + i), py = Math.round(y + j);
      if (d > 0 && d * d * strength > threshold(px, py)) c.fillRect(px, py, 1, 1);
    }
  }

  // Rolling ground: its height above the bottom at each x.
  function hills(r, base, swell, length) {
    const a = r() * 99, b = r() * 99;
    return Array.from({ length: W }, (_, x) => base + Math.sin(x / length + a) * swell + Math.sin(x / length * 2.7 + b) * swell * .4);
  }
  const ground = (heights, color, edge) => heights.forEach((h, x) => {
    box(s, x, H - h, 1, h + 1, color);
    if (edge) box(s, x, H - Math.round(h), 1, 1, edge);
  });

  function tree(x, y, length, angle, width, r) {
    if (length < 3) return;
    for (let k = 0; k < length; k++) {
      x += Math.cos(angle); y += Math.sin(angle);
      box(s, x - width / 2, y, Math.max(1, width), Math.max(1, width * .8), '#090913');
      if (r() < .12) angle += (r() - .5) * .5;
    }
    const branches = width > 3 ? 3 : 2;
    for (let k = 0; k < branches; k++) tree(x, y, length * (.55 + r() * .25), angle + (k - (branches - 1) / 2) * .8 + (r() - .5) * .4, width * .6, r);
  }

  function moon(x, y, r) {
    const disc = (cx, cy, size, color) => {
      for (let j = -size; j <= size; j++) for (let i = -size; i <= size; i++) if (Math.hypot(i, j) < size) box(s, cx + i, cy + j, 1, 1, color);
    };
    glow(s, x, y, Math.round(r * 2.2), '#6b6a94', .5);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.hypot(i, j) < r) box(s, x + i, y + j, 1, 1, Math.hypot(i + r / 4, j + r / 4) < r * .86 ? '#f4ecc9' : '#cfc3a0');
    }
    for (const [i, j, size] of [[-.38, -.29, .2], [.24, .14, .24], [-.19, .43, .15], [.43, -.43, .1]]) disc(x + i * r, y + j * r, Math.round(size * r), '#d8cda8');
  }

  function gravestone(x, y, h, cross) {
    const stone = '#33325a', light = '#58588a', carving = '#1b1b36';
    if (cross) {
      box(s, x + 3, y - h - 2, 3, h + 2, stone); box(s, x, y - h + 2, 9, 3, stone); box(s, x + 3, y - h - 2, 1, h + 2, light);
      return;
    }
    box(s, x, y - h + 2, 8, h, stone); box(s, x + 1, y - h, 6, 2, stone);
    box(s, x, y - h + 2, 1, h - 2, light); box(s, x + 1, y - h, 6, 1, light);
    box(s, x + 2, y - h + 5, 4, 1, carving); box(s, x + 2, y - h + 7, 3, 1, carving);
  }

  function drawScene() {
    const r = random(12), narrow = W < 240, mx = W * .9, my = H * .2;
    sky(['#080a18', '#10122a', '#1d1b40', '#332650', '#553459'], (x, y) => y / H * 1.12 + Math.max(0, .28 - Math.hypot(x - mx, y - my) / 230));
    for (let k = 0; k < W * H / 420; k++) box(s, r() * W, r() * H * .6, 1, 1, r() < .2 ? '#fff6d8' : '#6a6f9c');
    if (!narrow) moon(mx, my, 21);   // on a phone it would be right behind the heading
    for (let k = 0; k < 9; k++) {   // clouds
      const y = H * (.08 + r() * .35), x = r() * W, w = 30 + r() * 50;
      for (let j = 0; j < 4; j++) box(s, x + j * 5, y + j * 2, w - j * 9, 2, '#25234a');
    }
    ground(hills(r, H * .36, H * .04, 46), '#1c1a38');
    for (const [x, w, h] of [[-22, 10, 40], [-12, 26, 24], [10, 9, 54], [19, 16, 18]]) {   // a ruined keep with lit windows
      const left = W * .075 + x, base = H * .66;
      box(s, left, base - h, w, h + 14, '#141329');
      for (let i = 0; i < w; i += 4) box(s, left + i, base - h - 3, 2, 3, '#141329');
      box(s, left + w / 2 - 1, base - h + 7, 2, 4, '#e9b44c');
    }
    ground(hills(r, H * .25, H * .03, 33), '#131228', '#24224a');
    const near = hills(r, H * .13, 3, 25), scale = narrow ? .6 : 1;
    tree(W * .015, H * .92, 34 * scale, -1.35, 7 * scale, random(4));
    tree(W * .985, H * .92, 38 * scale, -1.8, 8 * scale, random(9));
    ground(near, '#0b0b17', '#2a2850');
    for (let x = 12; x < W; x += 15 + r() * 16) gravestone(x, H - near[Math.floor(x)] + 3, 9 + r() * 7, r() < .3);
    // Souls keep to the sides, where the page's panels don't cover them.
    souls = Array.from({ length: narrow ? 5 : 9 }, () => ({ x: r() < .5 ? r() * W * .15 : W - r() * W * .15, y: H * (.55 + r() * .33), phase: r() * 9 }));
  }

  function soul({ x, y, phase }) {
    x += Math.sin(step / 5 + phase) * 6; y += Math.sin(step / 3 + phase) * 4;
    const sway = step % 2;
    glow(g, x, y, 13, '#2b6f86', .75);
    box(g, x - 2, y - 1, 5, 4, '#7fe3ee'); box(g, x - 1, y - 3, 3, 7, '#7fe3ee');
    box(g, x - 1, y, 3, 2, '#f2ffff'); box(g, x, y - 1, 1, 1, '#f2ffff');
    box(g, x + sway, y - 5, 1, 2, '#7fe3ee'); box(g, x + 1 - sway, y - 7, 1, 1, '#2b6f86');
  }

  function draw() {
    g.drawImage(still, 0, 0);
    souls.forEach(soul);
    g.fillStyle = 'rgba(0, 0, 0, .18)';   // a little darker, so the page stands out
    g.fillRect(0, 0, W, H);
  }

  function fit() {
    const w = Math.ceil(innerWidth / PIXEL), h = Math.ceil(innerHeight / PIXEL);
    // Phones change the window's height as the address bar hides and shows. Don't redraw for that.
    if (w === W && h <= H && h > H * .75) return;
    W = canvas.width = still.width = w;
    H = canvas.height = still.height = h;
    canvas.style.width = W * PIXEL + 'px';
    canvas.style.height = H * PIXEL + 'px';
    drawScene();
    draw();
  }
  addEventListener('resize', fit);
  fit();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (!document.hidden) { step++; draw(); } }, 300);
}
