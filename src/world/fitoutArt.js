import { KINEMATICS } from '../config.js';

const FONT = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';
const INK = '#eef4f8';
const DIM = '#93a7b6';
const PANEL = '#0a1118';
const NAVY = '#0b1622';
const LINE = { 1: '#e2552d', 2: '#1fae8f' };

export const STATION = 'Halden Cross';
export const DEST = { 1: 'Calder Wharf', 2: 'Mossbank Hill' };

const SIZE = 2048;
const GUTTER = 8;
const SIGN_PX = 96;

function font(g, px, weight = 700) {
  g.font = `${weight} ${Math.max(4, Math.round(px))}px ${FONT}`;
}

function spacing(g, px) {
  if ('letterSpacing' in g) g.letterSpacing = `${Math.round(px)}px`;
}

function roundel(g, cx, cy, r, n) {
  g.fillStyle = LINE[n];
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  font(g, r * 1.38);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), cx, cy + r * 0.09);
}

function exitBox(g, cx, cy, s, letter) {
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(cx - s / 2, cy - s / 2, s, s, s * 0.16);
  g.fill();
  g.fillStyle = PANEL;
  font(g, s * 0.8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(letter, cx, cy + s * 0.07);
}

function arrow(g, cx, cy, s, deg, color = INK) {
  g.save();
  g.translate(cx, cy);
  g.rotate((deg * Math.PI) / 180);
  g.strokeStyle = color;
  g.lineWidth = s * 0.14;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, s * 0.36);
  g.lineTo(0, -s * 0.34);
  g.moveTo(-s * 0.27, -s * 0.07);
  g.lineTo(0, -s * 0.34);
  g.lineTo(s * 0.27, -s * 0.07);
  g.stroke();
  g.restore();
}

function logo(g, cx, cy, s, color = INK) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = s * 0.14;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.beginPath();
  g.moveTo(cx - s * 0.3, cy + s * 0.32);
  g.lineTo(cx - s * 0.3, cy - s * 0.04);
  g.arc(cx, cy - s * 0.04, s * 0.3, Math.PI, 0);
  g.lineTo(cx + s * 0.3, cy + s * 0.32);
  g.stroke();
  g.fillRect(cx - s * 0.46, cy + s * 0.32, s * 0.92, s * 0.11);
  g.beginPath();
  g.arc(cx, cy + s * 0.05, s * 0.095, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function fitted(g, text, px, track, max) {
  let size = px;
  for (let i = 0; i < 14; i++) {
    font(g, size);
    spacing(g, size * track);
    if (g.measureText(text).width <= max) break;
    size *= 0.95;
  }
}

function tokenWidth(g, tk, h) {
  if (tk[0] === 't') {
    font(g, tk[2] ? h * 0.4 : h * 0.5);
    let w = g.measureText(tk[1]).width;
    if (tk[2]) {
      font(g, h * 0.235, 500);
      w = Math.max(w, g.measureText(tk[2]).width);
    }
    return w;
  }
  if (tk[0] === 'l') return h * 0.68;
  if (tk[0] === 'x') return h * 0.62;
  if (tk[0] === 'a') return h * 0.6;
  if (tk[0] === 'i') return h * 0.72;
  return h * 0.06;
}

function drawToken(g, tk, x, h) {
  const w = tokenWidth(g, tk, h);
  const cy = h * 0.5;
  if (tk[0] === 't') {
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    if (tk[2]) {
      font(g, h * 0.4);
      g.fillText(tk[1], x, h * 0.36);
      g.fillStyle = DIM;
      font(g, h * 0.235, 500);
      g.fillText(tk[2], x, h * 0.74);
    } else {
      font(g, h * 0.5);
      g.fillText(tk[1], x, h * 0.54);
    }
  } else if (tk[0] === 'l') roundel(g, x + w / 2, cy, h * 0.33, tk[1]);
  else if (tk[0] === 'x') exitBox(g, x + w / 2, cy, h * 0.58, tk[1]);
  else if (tk[0] === 'a') arrow(g, x + w / 2, cy, h * 0.8, tk[1]);
  else if (tk[0] === 'i') logo(g, x + w / 2, cy - h * 0.04, h * 0.72);
  else {
    g.fillStyle = '#3a4854';
    g.fillRect(x + w / 2 - 1.5, h * 0.2, 3, h * 0.6);
  }
  return w;
}

function sign(left, right = [], bg = PANEL) {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const gap = h * 0.2;
    let x = h * 0.24;
    for (const tk of left) x += drawToken(g, tk, x, h) + gap;
    let total = 0;
    for (const tk of right) total += tokenWidth(g, tk, h) + gap;
    x = w - h * 0.24 - total + gap;
    for (const tk of right) x += drawToken(g, tk, x, h) + gap;
  };
}

function nameBoard(n) {
  return (g, w, h) => {
    g.fillStyle = NAVY;
    g.fillRect(0, 0, w, h);
    g.fillStyle = LINE[n];
    g.fillRect(0, h * 0.82, w, h * 0.18);
    g.fillStyle = INK;
    fitted(g, STATION.toUpperCase(), h * 0.4, 0.085, w - h * 1.9);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(STATION.toUpperCase(), w / 2, h * 0.43);
    spacing(g, 0);
    logo(g, h * 0.52, h * 0.38, h * 0.5);
    roundel(g, w - h * 0.52, h * 0.41, h * 0.25, n);
  };
}

function entranceArt(letter) {
  return (g, w, h) => {
    g.fillStyle = PANEL;
    g.fillRect(0, 0, w, h);
    logo(g, h * 0.66, h * 0.46, h * 0.74);
    g.fillStyle = INK;
    fitted(g, STATION.toUpperCase(), h * 0.54, 0.07, w - h * 4.15);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(STATION.toUpperCase(), h * 1.3, h * 0.55);
    spacing(g, 0);
    exitBox(g, w - h * 0.62, h * 0.5, h * 0.64, letter);
    roundel(g, w - h * 1.5, h * 0.5, h * 0.31, 2);
    roundel(g, w - h * 2.25, h * 0.5, h * 0.31, 1);
  };
}

function pylonArt(letter) {
  return (g, w, h) => {
    g.fillStyle = '#070b10';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#dfe9f0';
    g.fillRect(w * 0.07, w * 0.07, w * 0.86, w * 0.86);
    logo(g, w / 2, w * 0.47, w * 0.7, '#0b1118');
    roundel(g, w * 0.28, w * 1.3, w * 0.17, 1);
    roundel(g, w * 0.72, w * 1.3, w * 0.17, 2);
    const words = STATION.toUpperCase().split(' ');
    const top = w * 1.62;
    const bottom = h - w * 0.98;
    g.save();
    g.translate(w / 2, (top + bottom) / 2);
    g.rotate(Math.PI / 2);
    g.fillStyle = INK;
    font(g, w * 0.36);
    spacing(g, w * 0.03);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words[0], 0, -w * 0.2);
    g.fillText(words[1] || '', 0, w * 0.24);
    spacing(g, 0);
    g.restore();
    g.fillStyle = '#2a3642';
    g.fillRect(w * 0.07, bottom + w * 0.06, w * 0.86, 3);
    exitBox(g, w / 2, h - w * 0.5, w * 0.6, letter);
  };
}

function tvmArt(g, w, h) {
  g.fillStyle = '#0c2238';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#cfe2f1';
  g.fillRect(0, 0, w, h * 0.17);
  for (let i = 0; i < 6; i++) {
    const cx = (i % 3) * (w * 0.3) + w * 0.07;
    const cy = Math.floor(i / 3) * (h * 0.3) + h * 0.25;
    g.fillStyle = i === 1 ? LINE[1] : i === 5 ? LINE[2] : '#7fa6c6';
    g.beginPath();
    g.roundRect(cx, cy, w * 0.26, h * 0.24, 5);
    g.fill();
  }
  g.fillStyle = '#e8f1f7';
  g.fillRect(w * 0.07, h * 0.87, w * 0.55, h * 0.06);
}

function mapArt(g, w, h) {
  g.fillStyle = '#d6e0e7';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#b4cbdc';
  g.beginPath();
  g.moveTo(0, h * 0.82);
  g.bezierCurveTo(w * 0.3, h * 0.7, w * 0.55, h * 0.98, w, h * 0.8);
  g.lineTo(w, h * 0.92);
  g.bezierCurveTo(w * 0.55, h * 1.08, w * 0.3, h * 0.82, 0, h * 0.94);
  g.fill();
  const routes = [
    ['#8696a3', 6, [[30, 70], [130, 70], [190, 120], [256, 120], [330, 120], [400, 70], [490, 70]]],
    ['#5f7f9d', 6, [[60, 320], [120, 262], [256, 262], [350, 262], [420, 300], [492, 300]]],
    ['#a4a29a', 6, [[110, 30], [110, 120], [150, 176], [150, 262], [100, 330]]],
    [LINE[1], 9, [[18, 196], [150, 196], [196, 176], [330, 176], [392, 226], [496, 226]]],
    [LINE[2], 9, [[256, 44], [256, 120], [256, 176], [256, 262], [304, 306], [304, 344]]],
  ];
  for (const [color, lw, pts] of routes) {
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.stroke();
    for (const p of pts) {
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#17222c';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(p[0], p[1], lw * 0.62, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#17222c';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(256, 176, 12, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#17222c';
  font(g, 17);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(STATION, 274, 156);
  font(g, 21);
  g.fillText('Night network', 16, 22);
  roundel(g, w - 60, 24, 13, 1);
  roundel(g, w - 26, 24, 13, 2);
}

function posterArt(k) {
  return (g, w, h) => {
    if (k === 0) {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0d1b33');
      sky.addColorStop(1, '#2d6f86');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e9f2f6';
      g.beginPath();
      g.arc(w * 0.68, h * 0.26, w * 0.15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#09111c';
      const tops = [0.62, 0.5, 0.58, 0.44, 0.55, 0.66, 0.48, 0.6];
      tops.forEach((t, i) => g.fillRect((i * w) / 8, h * t, w / 8 + 1, h));
      g.fillStyle = '#e9f2f6';
      font(g, w * 0.15);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('OPEN LATE', w / 2, h * 0.86);
    } else if (k === 1) {
      g.fillStyle = '#cfdbe3';
      g.fillRect(0, 0, w, h);
      g.fillStyle = LINE[2];
      g.fillRect(0, h * 0.64, w, h * 0.09);
      g.fillStyle = '#122030';
      font(g, w * 0.62);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('24', w / 2, h * 0.36);
      font(g, w * 0.13);
      g.fillText('hours, all lines', w / 2, h * 0.84);
    } else if (k === 2) {
      g.fillStyle = '#0c1118';
      g.fillRect(0, 0, w, h);
      g.lineWidth = w * 0.035;
      for (let i = 5; i >= 1; i--) {
        g.strokeStyle = i % 2 ? LINE[1] : '#d8e3ea';
        g.beginPath();
        g.arc(w / 2, h * 0.4, i * w * 0.075, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#e9f2f6';
      font(g, w * 0.2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('ECHO', w / 2, h * 0.8);
      font(g, w * 0.075, 500);
      g.fillText('live at the arches', w / 2, h * 0.91);
    } else {
      g.fillStyle = '#b9cedd';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#10202e';
      font(g, w * 0.16);
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      ['Mind', 'the gap', 'between', 'night &', 'morning'].forEach((s, i) => g.fillText(s, w * 0.1, h * (0.16 + i * 0.15)));
      g.fillStyle = LINE[1];
      g.fillRect(w * 0.1, h * 0.88, w * 0.36, h * 0.03);
    }
  };
}

function vendArt(seed, hash) {
  return (g, w, h) => {
    g.fillStyle = '#0d1116';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9dbe6';
    g.fillRect(10, 10, w - 20, h - 20);
    const cool = ['#5f8fb0', '#e9f2f6', '#2c4c66', '#8fb6c9', '#3d6f8f', '#b7c7d2'];
    const rows = 5;
    const cols = 6;
    for (let r = 0; r < rows; r++) {
      const y0 = 18 + (r * (h - 36)) / rows;
      const rh = (h - 36) / rows;
      g.fillStyle = '#2a3440';
      g.fillRect(10, y0 + rh - 7, w - 20, 5);
      for (let c = 0; c < cols; c++) {
        const k = hash(c + seed * 17, r, 91 + seed);
        g.fillStyle = k < 0.07 ? LINE[1] : k < 0.15 ? LINE[2] : cool[Math.floor(hash(c + 3, r + seed * 5, 13) * cool.length)];
        const cw = (w - 40) / cols;
        const tall = r < 2 ? 0.78 : 0.6;
        g.beginPath();
        g.roundRect(20 + c * cw + cw * 0.14, y0 + rh - 8 - rh * tall, cw * 0.72, rh * tall, cw * 0.2);
        g.fill();
      }
    }
  };
}

function goArt(g, w, h) {
  g.fillStyle = '#03120b';
  g.fillRect(0, 0, w, h);
  arrow(g, w / 2, h / 2, w * 0.92, 0, '#3dffa0');
}

function stopArt(g, w, h) {
  g.fillStyle = '#150403';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff3d22';
  g.beginPath();
  g.roundRect(w * 0.16, h * 0.38, w * 0.68, h * 0.24, h * 0.08);
  g.fill();
}

function helpArt(g, w, h) {
  g.fillStyle = '#123a66';
  g.fillRect(0, 0, w, h);
  g.fillStyle = INK;
  font(g, h * 0.56);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Help', w / 2, h * 0.54);
}

function signDefs() {
  const defs = [];
  const add = (name, width, height, left, right) => defs.push({ name, w: Math.round((SIGN_PX * width) / height), h: SIGN_PX, draw: sign(left, right) });
  const L1 = ['l', 1];
  const L2 = ['l', 2];
  const up = ['a', 0];
  const right = ['a', 90];
  const down = ['a', 180];
  const left = ['a', 270];
  const bar = ['|'];
  add('trains', 4.4, 0.42, [up, ['t', 'Trains'], bar, L1, ['t', 'Eastbound'], L2, ['t', 'Southbound']], []);
  add('exitA', 4.4, 0.42, [['x', 'A'], ['t', 'Exit A', 'Plaza · Corner Street']], [['t', 'Way out'], up]);
  add('exitB', 4.4, 0.42, [['x', 'B'], ['t', 'Exit B', 'Market Row · Park']], [['t', 'Way out'], up]);
  add('lobbyL', 4.4, 0.42, [left, ['t', 'Tickets'], bar, ['i'], ['t', 'Information']], [['t', 'Trains'], L1, L2, up]);
  add('lobbyR', 4.4, 0.42, [up, ['t', 'Trains'], L1, L2], [['i'], ['t', 'Tickets'], right]);
  add('cornF', 2.1, 0.42, [L1, up, bar, L2, ['a', 315]], []);
  add('cornR', 2.1, 0.42, [L1, up, bar, ['x', 'A'], right], []);
  add('backF', 2.1, 0.42, [['x', 'A'], ['t', 'Exit'], up], []);
  add('backR', 2.1, 0.42, [L2, up, bar, ['x', 'B'], up], []);
  add('down1', 2.4, 0.42, [L1, ['t', 'Platform 1', `Eastbound · ${DEST[1]}`]], [down]);
  add('down2', 2.4, 0.42, [L2, ['t', 'Platform 2', `Southbound · ${DEST[2]}`]], [down]);
  add('out1', 2.4, 0.42, [['t', 'Way out'], ['x', 'A'], ['x', 'B']], [L2, up]);
  add('out2', 2.4, 0.42, [['t', 'Way out'], ['x', 'A'], ['x', 'B']], [L1, up]);
  add('plat1', 2.4, 0.42, [L1, ['t', 'Platform 1', `Eastbound · ${DEST[1]}`]], []);
  add('plat2', 2.4, 0.42, [L2, ['t', 'Platform 2', `Southbound · ${DEST[2]}`]], []);
  add('way1', 2.4, 0.42, [up, ['t', 'Way out']], [L2]);
  add('way2', 2.4, 0.42, [up, ['t', 'Way out']], [L1]);
  add('dir1', 4.0, 0.6, [L1, ['t', 'Eastbound', `${DEST[1]} · Harbour East`]], [right]);
  add('dir2', 4.0, 0.6, [left, L2, ['t', 'Southbound', `${DEST[2]} · Fen Lane`]], []);
  add('wayR', 4.0, 0.6, [['t', 'Way out'], ['x', 'A'], ['x', 'B'], bar, L2], [right]);
  add('wayL', 4.0, 0.6, [left, ['t', 'Way out'], ['x', 'A'], ['x', 'B'], bar, L1], []);
  add('info', 1.6, 0.2, [['i'], ['t', 'Information']], []);
  add('tickets', 0.6, 0.11, [['t', 'Tickets']], []);
  return defs;
}

export function createArt(ctx) {
  const { hash2 } = ctx.hash;
  const defs = signDefs();
  defs.push({ name: 'name1', w: 1000, h: 176, draw: nameBoard(1) });
  defs.push({ name: 'name2', w: 1000, h: 176, draw: nameBoard(2) });
  defs.push({ name: 'entA', w: 1000, h: 116, draw: entranceArt('A') });
  defs.push({ name: 'entB', w: 1000, h: 116, draw: entranceArt('B') });
  defs.push({ name: 'pylA', w: 936, h: 192, draw: pylonArt('A'), rot: true });
  defs.push({ name: 'pylB', w: 936, h: 192, draw: pylonArt('B'), rot: true });
  defs.push({ name: 'tvm', w: 160, h: 128, draw: tvmArt });
  defs.push({ name: 'map', w: 512, h: 352, draw: mapArt });
  for (let k = 0; k < 4; k++) defs.push({ name: `poster${k}`, w: 192, h: 288, draw: posterArt(k) });
  for (let k = 0; k < 2; k++) defs.push({ name: `vend${k}`, w: 192, h: 288, draw: vendArt(k + 1, hash2) });
  defs.push({ name: 'go', w: 64, h: 64, draw: goArt });
  defs.push({ name: 'stop', w: 64, h: 64, draw: stopArt });
  defs.push({ name: 'help', w: 128, h: 64, draw: helpArt });

  const order = defs.map((d, i) => ({ d, i })).sort((p, q) => q.d.h - p.d.h || p.i - q.i).map((p) => p.d);
  const shelves = [];
  let top = GUTTER;
  for (const d of order) {
    let shelf = shelves.find((s) => s.h >= d.h && s.x + d.w + GUTTER <= SIZE);
    if (!shelf) {
      shelf = { y: top, h: d.h, x: GUTTER };
      shelves.push(shelf);
      top += d.h + GUTTER;
    }
    d.x = shelf.x;
    d.y = shelf.y;
    shelf.x += d.w + GUTTER;
  }
  if (top > SIZE) console.warn(`fitout: sign atlas overflows (${top} of ${SIZE} px)`);

  const slots = {};
  const texture = ctx.text.canvasTexture(SIZE, SIZE, (g) => {
    g.fillStyle = PANEL;
    g.fillRect(0, 0, SIZE, SIZE);
    for (const d of defs) {
      g.save();
      g.translate(d.x, d.y);
      g.beginPath();
      g.rect(0, 0, d.w, d.h);
      g.clip();
      if (d.rot) {
        g.translate(0, d.h);
        g.rotate(-Math.PI / 2);
        d.draw(g, d.h, d.w);
      } else {
        d.draw(g, d.w, d.h);
      }
      g.restore();
      slots[d.name] = { u0: d.x / SIZE, u1: (d.x + d.w) / SIZE, v0: 1 - (d.y + d.h) / SIZE, v1: 1 - d.y / SIZE, rot: !!d.rot };
    }
  });
  return { texture, slots, used: top };
}

const SCREEN_W = 512;
const SCREEN_H = 320;

function rect(x, y, w, h) {
  return { u0: x / SCREEN_W, u1: (x + w) / SCREEN_W, v0: 1 - (y + h) / SCREEN_H, v1: 1 - y / SCREEN_H, rot: false };
}

export const SCREEN = {
  row1: rect(0, 0, 512, 128),
  row2: rect(0, 128, 512, 128),
  both: rect(0, 0, 512, 256),
  clock: rect(0, 256, 256, 64),
};

function two(n) {
  return n < 10 ? `0${n}` : String(n);
}

function statusText(timetable, id, t) {
  const tr = timetable.trainAt(id, t);
  if (tr.phase === 'arriving' && tr.v < KINEMATICS.vMax - 1e-4) return 'Arriving';
  if (tr.phase === 'dwell') return tr.doors > 0.01 ? 'Boarding' : tr.u < 2 ? 'Arriving' : 'Departing';
  const s = Math.max(0, Math.ceil(timetable.nextStop(id, t) - t));
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}

export function createScreen(ctx) {
  const { timetable } = ctx;
  let last = null;
  const texture = ctx.text.canvasTexture(SCREEN_W, SCREEN_H, (g) => {
    g.fillStyle = '#04070a';
    g.fillRect(0, 0, SCREEN_W, SCREEN_H);
  });
  const g = texture.image.getContext('2d');

  function draw(t) {
    const second = Math.floor(t + 1e-6);
    if (second === last) return false;
    last = second;
    g.fillStyle = '#04070a';
    g.fillRect(0, 0, SCREEN_W, SCREEN_H);
    [['l1', 1], ['l2', 2]].forEach(([id, n], i) => {
      const y = i * 128;
      roundel(g, 64, y + 64, 46, n);
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = DIM;
      font(g, 30, 600);
      g.fillText(DEST[n], 130, y + 28);
      g.fillStyle = INK;
      font(g, 72);
      g.fillText(statusText(timetable, id, second), 126, y + 86);
      g.fillStyle = '#1c2934';
      g.fillRect(0, y + 125, SCREEN_W, 3);
    });
    const s = Math.floor(timetable.mod(second, ctx.T));
    g.fillStyle = INK;
    font(g, 50);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`23:${two(41 + Math.floor(s / 60))}:${two(s % 60)}`, 128, 292);
    texture.needsUpdate = true;
    return true;
  }

  return { texture, draw, status: (id, t) => statusText(timetable, id, t) };
}
