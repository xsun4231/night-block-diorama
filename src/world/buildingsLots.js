import { Color } from 'three';
import { BASE, GROUND, STYLE, framesOf, makeFrame, shade } from './buildingsKit.js';
import { FONT } from './buildingsArt.js';

const SPLIT = 3;
const MID = 14.7;
const REAR = 18.4;
const DARK = 0x242426;

const MAPS = {
  fl: { rect: (a0, c0, a1, c1) => [a0, c0, a1, c1], pt: (a, c) => [a, c], side: { p: 's', r: 'n', g: 'w', i: 'e' } },
  br: { rect: (a0, c0, a1, c1) => [c0, a0, c1, a1], pt: (a, c) => [c, a], side: { p: 'e', r: 'w', g: 'n', i: 's' } },
};

function tier(k, m, a0, c0, a1, c1, top, ext, o) {
  const [x0, z0, x1, z1] = m.rect(a0, c0, a1, c1);
  const letters = (roles) => [...roles].map((q) => m.side[q]).join('');
  if (ext) k.block(x0, z0, x1, z1, BASE, SPLIT, { ...o, sides: letters(ext), top: false });
  const b = k.block(x0, z0, x1, z1, SPLIT, top, o);
  return { ...b, y0: BASE, a0, a1, c0, c1, p: b[m.side.p], r: b[m.side.r], g: b[m.side.g], i: b[m.side.i], letters };
}

function capOf(wall) {
  return { color: wall.color, style: wall.style, p: wall.p, coping: shade(wall.color, 0.72) };
}

function dress(k, m, r, t, kind) {
  const y = t.y1;
  const a0 = t.a0 + 0.45;
  const a1 = t.a1 - 0.45;
  const c0 = t.c0 + 0.45;
  const c1 = t.c1 - 0.3;
  const am = (a0 + a1) / 2;
  const cm = (c0 + c1) / 2;
  const P = m.pt;
  if (kind === 0) {
    const half = Math.min(1.0, (a1 - a0) / 2 - 0.1);
    k.skylight(...m.rect(am - half, cm - 0.5, am + half, cm + 0.5), y, k.kelvin(2350, r.range(0.12, 0.2)));
    const q = P(a1 - 0.2, c1 - 0.25);
    k.vent(q[0], q[1], y, 0.3);
  } else if (kind === 1) {
    let q = P(a0 + 0.6, cm);
    k.acRoof(q[0], q[1], y, 0.9, 0.9, 0.42);
    q = P(a1 - 0.3, c1 - 0.3);
    k.vent(q[0], q[1], y, 0.3);
  } else if (kind === 2) {
    const d = m.rect(a0, cm - 0.16, a1 - 0.5, cm + 0.16);
    k.box(d[0], y, d[1], d[2], y + 0.26, d[3], 0x6c6e70, STYLE.metal);
    let q = P(a1 - 0.25, cm);
    k.vent(q[0], q[1], y, 0.3, 0.12);
    q = P(a0 + 0.3, c1 - 0.2);
    k.vent(q[0], q[1], y, 0.3);
  } else {
    const h = m.rect(a1 - 1.0, c1 - 1.0, a1 - 0.1, c1 - 0.1);
    k.box(h[0], y, h[1], h[2], y + 0.26, h[3], 0x5a5c5e, STYLE.metal);
    k.box(h[0] - 0.04, y + 0.26, h[1] - 0.04, h[2] + 0.04, y + 0.31, h[3] + 0.04, 0x3c3e40, STYLE.metal);
    const q = P(a0 + 0.6, c0 + 0.5);
    k.acRoof(q[0], q[1], y, 0.9, 0.9, 0.42);
  }
}

function terrace(k, m, r, a0, a1, o) {
  const end = o.end ? 'g' : '';
  const cr = o.cRear || REAR;
  const low = { ...o.wall, top: true };
  const rear = tier(k, m, a0, cr, a1, 24, o.rear, `p${end}`, { ...o.wall, top: o.rearTop });
  const mid = tier(k, m, a0, MID, a1, cr, o.mid || 5.4, end, low);
  const front = tier(k, m, a0, 12, a1, MID, o.front || 3.95, `r${end}`, low);
  const cap = capOf(o.wall);
  if (o.parapet !== 0) k.parapet(rear, o.parapet || 0.45, cap);
  k.parapet(mid, 0.5, { ...cap, sides: mid.letters('rgi') });
  k.parapet(front, 0.45, { ...cap, sides: front.letters('rgi') });
  const roofs = o.roofs || [0, 1];
  const rr = r.fork(`roof${a0}`);
  dress(k, m, rr, front, roofs[0]);
  dress(k, m, rr, mid, roofs[1]);
  k.shop(rear.p, 0, rear.p.w, { gh: o.gh, ...o.plaza });
  k.shop(front.r, 0, front.r.w, { gh: front.y1, ...o.road });
  const win = { rng: r, frame: o.frame, ...o.win };
  k.windows(rear.p, 0.4, rear.p.w - 0.4, o.gh, o.floors, o.fh, win);
  k.windows(rear.r, 0.4, rear.r.w - 0.4, o.gh, o.floors, o.fh, { ...win, minY: mid.y1 + 0.8, box: 0, rail: false });
  const sy = front.y1 + 0.66;
  const n = Math.max(1, Math.round(mid.r.w / 1.9));
  for (let j = 0; j < n; j++) {
    const c = (mid.r.w * (j + 0.5)) / n;
    k.windowAt(mid.r, c - 0.55, c + 0.55, sy, mid.y1 - 0.24, { rng: r, frame: o.frame, bars: 1, lit: 0.3 });
  }
  if (o.end) {
    if (o.gable === 'windows') k.windows(rear.g, 0.9, rear.g.w - 0.9, o.gh, o.floors, o.fh, { ...win, cols: 2, box: 0, rail: false, ac: 0 });
    k.pipe(rear.g, 0.3, BASE, o.rear - 0.3);
    k.pipe(mid.g, mid.g.w / 2, BASE, mid.y1);
    k.acWall(front.g, front.g.w / 2, 2.7);
  }
  return { rear, mid, front };
}

function corner(k, m, r, o) {
  const a0 = -18.3;
  const an = -14.7;
  const P = m.pt;
  const wing = tier(k, m, a0, 20, -12, 24, 3.7, 'pi', { ...o.wall, roof: 0x5c4a3a, roofStyle: STYLE.wood });
  const nose = tier(k, m, an, 12, -12, 20, 3.9, 'ri', o.wall2);
  const road = tier(k, m, a0, 12, an, MID, 3.9, 'r', o.wall2);
  const main = tier(k, m, a0, MID, an, 20, 5.45, '', o.wall);
  const cap1 = capOf(o.wall);
  const cap2 = capOf(o.wall2);
  k.parapet(wing, 0.3, { ...cap1, sides: wing.letters('pi') });
  k.parapet(nose, 0.45, { ...cap2, sides: nose.letters('rip') });
  k.parapet(road, 0.45, { ...cap2, sides: road.letters('r') });
  k.parapet(main, 0.5, { ...cap1, sides: main.letters('pri') });
  k.railing(wing.p, 0.12, wing.p.w - 0.12, 4.0, 0.55, -0.1);
  k.railing(wing.i, 0.12, wing.i.w - 0.12, 4.0, 0.55, -0.1);

  k.shop(wing.p, 0, wing.p.w, { gh: 3.7, ...o.plaza });
  k.shop(wing.i, o.sideFrom || 0, o.sideTo || wing.i.w, { gh: 3.7, ...o.plazaSide });
  k.shop(nose.i, 0, nose.i.w, { gh: 3.9, ...o.inner });
  k.shop(nose.r, 0, nose.r.w, { gh: 3.9, ...o.innerSide });
  k.shop(road.r, 0, road.r.w, { gh: 3.9, ...o.road });

  const wf = { rng: r, frame: o.frame, lit: 0.55 };
  k.windowAt(main.p, 0.5, 1.5, 3.8, 5.05, { ...wf, lit: 1 });
  k.windowAt(main.p, 2.1, 3.1, 4.3, 5.05, wf);
  for (let j = 0; j < 3; j++) {
    const c = (main.i.w * (j + 0.5)) / 3;
    k.windowAt(main.i, c - 0.6, c + 0.6, 4.56, 5.12, { ...wf, lit: 0.4 });
  }
  for (let j = 0; j < 2; j++) {
    const c = (main.r.w * (j + 0.5)) / 2;
    k.windowAt(main.r, c - 0.55, c + 0.55, 4.56, 5.12, { ...wf, lit: 0.3 });
  }

  const bulb = k.kelvin(2400, 6);
  const p0 = P(a0 + 0.3, 23.55);
  const p1 = P(-12.35, 23.55);
  const w0 = P(a0 + 0.3, 20.06);
  const w1 = P(an - 0.15, 20.06);
  k.post(p0[0], p0[1], 3.7, 5.7);
  k.post(p1[0], p1[1], 3.7, 5.7);
  k.strings([p0[0], 5.66, p0[1]], [p1[0], 5.66, p1[1]], 13, 0.4, bulb);
  k.strings([p0[0], 5.66, p0[1]], [w0[0], 5.3, w0[1]], 7, 0.3, bulb);
  k.strings([p1[0], 5.66, p1[1]], [w1[0], 5.3, w1[1]], 9, 0.4, bulb);
  const size = P(2.3, 0.4);
  for (const a of [-16.9, -13.9]) {
    const q = P(a, 23.5);
    k.planter(q[0], q[1], 3.7, size[0], size[1], 0.3, r);
  }
  for (const [a, c] of [[-16.7, 22.0], [-14.0, 21.6]]) {
    const q = P(a, c);
    k.cyl(q[0], 3.7 + 0.36, q[1], 0.03, 0.72, DARK, { seg: 5 }, STYLE.metal);
    k.cyl(q[0], 3.7 + 0.73, q[1], 0.36, 0.03, 0x6a5a48, { seg: 10 }, STYLE.wood);
    for (const da of [-0.55, 0.55]) {
      const s = P(a + da, c + 0.15);
      k.cyl(s[0], 3.7 + 0.22, s[1], 0.15, 0.44, 0x3a3430, { seg: 8 });
    }
  }

  const glowDim = k.kelvin(2350, 0.2);
  k.skylight(...m.rect(-14.3, 13.2, -12.7, 15.0), 3.9, glowDim);
  k.skylight(...m.rect(-14.3, 16.7, -12.7, 18.5), 3.9, glowDim);
  k.skylight(...m.rect(-17.7, 12.7, -15.5, 13.9), 3.9, k.kelvin(2350, 0.14));
  let q = P(-13.5, 19.3);
  k.vent(q[0], q[1], 3.9, 0.3);
  q = P(-16.5, 16.3);
  k.acRoof(q[0], q[1], 5.45, 1.0, 0.8, 0.42);
  q = P(-17.5, 18.9);
  k.vent(q[0], q[1], 5.45, 0.32);
  q = P(-15.4, 18.6);
  k.acRoof(q[0], q[1], 5.45, 0.8, 0.8, 0.42);
  return { wing, nose, road, main };
}

function lotFL(k, env) {
  const { art, kelvin, L, lamp, neonRed } = env;
  const m = MAPS.fl;
  const r = env.rng.fork('fl');
  const P = m.pt;

  const A = terrace(k, m, r, -31, -27.3, {
    end: true,
    wall: { color: 0x8a5c4a, style: STYLE.brick, roof: 0x44403c, roofStyle: STYLE.gravel },
    rear: 11.4,
    parapet: 0.5,
    gh: 3.8,
    floors: 3,
    fh: 2.53,
    frame: 0x2c2622,
    roofs: [2, 1],
    win: { w: 0.95, h: 1.4, cols: 2, hood: 0x8f8676, lit: 0.36, box: 0.35 },
    plaza: { room: art.rooms.books, glow: kelvin(2350, 1.15), frame: 0x24362c, fascia: 0x1b2a22, sign: { r: L('PAPER MOON', { font: FONT.SERIF }), cap: 0.3, color: kelvin(2700, 1.7) }, signLamps: kelvin(2600, 6), fake: [3.0], spill: kelvin(2350, 0.1) },
    road: { room: art.rooms.laundry, glow: kelvin(3000, 0.95), frame: 0x3a444c, fascia: 0x222c36, sign: { r: L('SUDS & SPIN', { font: FONT.SANS }), cap: 0.27, color: kelvin(3200, 1.6) }, fake: [0.85], step: true, spill: kelvin(2800, 0.1) },
  });
  k.fglow(A.rear.g, 0.5, 5.1, 4.6, 7.475, 0.02, art.mural, kelvin(3000, 0.3));
  for (const s of [1.6, 4.0]) {
    k.fbox(A.rear.g, s - 0.02, s + 0.02, 7.86, 7.9, 0, 0.5, DARK, STYLE.metal);
    k.febox(A.rear.g, s - 0.14, s + 0.14, 7.8, 7.86, 0.4, 0.52, kelvin(2800, 6));
  }
  k.windows(A.rear.g, 0.9, A.rear.g.w - 0.9, 3.8 + 2.53 * 2, 1, 2.53, { rng: r, frame: 0x2c2622, w: 0.95, h: 1.4, cols: 2, lit: 0.3 });
  let q = P(-29.2, 20.3);
  k.acRoof(q[0], q[1], 11.4, 1.0, 0.8, 0.5);
  q = P(-30.2, 22.8);
  k.antenna(q[0], q[1], 11.4, 3.0);
  q = P(-28.2, 22.6);
  k.vent(q[0], q[1], 11.4, 0.36);

  const B = terrace(k, m, r, -27.3, -22.2, {
    wall: { color: 0x968c78, style: STYLE.plain, roof: 0x4c4c4a, roofStyle: STYLE.membrane },
    rear: 9.3,
    gh: 4.1,
    floors: 2,
    fh: 2.6,
    frame: 0x4c3c2e,
    roofs: [0, 3],
    win: { w: 1.1, h: 1.55, cols: 3, rail: true, cross: true, lit: 0.42 },
    plaza: { room: art.rooms.cafe, glow: kelvin(2350, 1.25), frame: 0x4a2c1e, fascia: 0x341c12, fasciaH: 0.5, head: 2.86, sign: { r: L('Cafe Odette', { font: FONT.SERIF, italic: true }), cap: 0.3, color: kelvin(2500, 1.9) }, awning: { depth: 1.2, c1: 0x7a2e24, c2: 0x9a907c }, spill: kelvin(2350, 0.12) },
    road: { shutter: 0x6c6e6c, frame: 0x3c3a36, fascia: 0x2c3640, sign: { r: L('TAILOR BELLO', { font: FONT.SLAB }), cap: 0.26, color: 0xb4a98e, paint: true }, fake: [2.55] },
  });
  const fizz = L('FIZZ', { font: FONT.HEAVY, px: 128, scale: 0.86, italic: true, pad: 28 });
  k.billboard(B.rear.p, 0.35, B.rear.p.w - 0.35, 10.0, 11.9, -0.55, fizz, kelvin(3000, 2.0), 9.3, new Color().setRGB(0.1, 0.014, 0.012));
  k.laundry(P(-26.6, 20.4), P(-23.0, 20.4), 9.3, r);
  k.skylight(...m.rect(-25.9, 20.9, -24.2, 22.0), 9.3, kelvin(2350, 0.2));
  q = P(-23.2, 22.4);
  k.vent(q[0], q[1], 9.3, 0.6);

  const C = terrace(k, m, r, -22.2, -18.3, {
    cRear: 18.6,
    rearTop: false,
    parapet: 0,
    wall: { color: 0x4e6a5c, style: STYLE.tile, roof: 0x47443f, roofStyle: STYLE.gravel },
    rear: 9.0,
    gh: 3.8,
    floors: 2,
    fh: 2.6,
    frame: 0x1e2a26,
    roofs: [1, 0],
    win: { w: 1.0, h: 1.4, cols: 2, hood: 0x2c3a34, lit: 0.4, ac: 0.3 },
    plaza: { room: art.rooms.ramen, glow: kelvin(2300, 1.35), frame: 0x3a1c14, fascia: 0x18120e, sign: { r: L('HANA RAMEN', { font: FONT.HEAVY }), cap: 0.33, color: neonRed }, fake: [3.0], spill: kelvin(2300, 0.13) },
    road: { room: art.rooms.bikes, glow: kelvin(2500, 0.9), frame: 0x2c3438, fascia: 0x1c2428, sign: { r: L('VELO REPAIR', { font: FONT.SLAB }), cap: 0.27, color: kelvin(2800, 1.5) }, spill: kelvin(2500, 0.09) },
  });
  k.gableRoof(C.rear.p, 24 - 18.6, 9.0, 11.3, 0x6a4236, 0x4e6a5c, STYLE.tile, 0);
  const cw = C.rear.p.w;
  k.windowAt(C.rear.p, cw / 2 - 0.4, cw / 2 + 0.4, 9.5, 10.25, { rng: r, frame: 0x1e2a26, bars: 0, lit: 1 });
  const ch = m.rect(-21.7, 20.2, -21.1, 20.8);
  k.box(ch[0], 9.4, ch[1], ch[2], 11.8, ch[3], 0x6a4a3e, STYLE.brick);
  k.box(ch[0] - 0.05, 11.8, ch[1] - 0.05, ch[2] + 0.05, 11.9, ch[3] + 0.05, 0x3a3836);
  k.fbox(C.rear.p, 0.43, 0.47, 3.4, 3.44, 0, 0.5, DARK, STYLE.metal);
  k.fbox(C.rear.p, 0.44, 0.46, 3.3, 3.4, 0.44, 0.46, DARK, STYLE.metal);
  k.esphere(k.X(C.rear.p, 0.45, 0.45), 3.1, k.Z(C.rear.p, 0.45, 0.45), 0.17, env.lantern, 0, 0, 0.22);

  const D = corner(k, m, r, {
    wall: { color: 0x75736b, style: STYLE.panel, roof: 0x44423e, roofStyle: STYLE.gravel },
    wall2: { color: 0x3e4c54, style: STYLE.tile, p: 1, roof: 0x45433f, roofStyle: STYLE.gravel },
    frame: 0x2a2c2e,
    sideTo: 2.7,
    plaza: { room: art.rooms.mart, glow: kelvin(2900, 1.3), frame: 0x7c7e7a, fascia: 0x26282a, sign: { r: L('NITE OWL MART', { font: FONT.HEAVY, bg: '#f2bc40', color: '#241410' }), cap: 0.3, color: kelvin(2900, 0.95) }, spill: kelvin(2800, 0.14) },
    plazaSide: { room: art.rooms.mart, glow: kelvin(2900, 1.2), frame: 0x7c7e7a, fascia: 0x26282a, spill: kelvin(2800, 0.1) },
    inner: { room: art.rooms.flowers, glow: kelvin(2450, 1.2), frame: 0x2e3c34, fascia: 0x222e28, fasciaH: 0.46, sign: { r: L('Margo Flowers', { font: FONT.SERIF, italic: true }), cap: 0.3, color: kelvin(2600, 1.8) }, awning: { depth: 1.1, c1: 0x46583e, c2: 0x968e7a }, spill: kelvin(2450, 0.1) },
    innerSide: { room: art.rooms.flowers, glow: kelvin(2450, 1.1), frame: 0x2e3c34, fascia: 0x222e28, fasciaH: 0.46, spill: kelvin(2450, 0.08) },
    road: { shutter: 0x5e6864, frame: 0x2e3c34, fascia: 0x222e28, fasciaH: 0.46 },
  });
  k.vendor(D.wing.i, 3.35, kelvin(3000, 0.9));

  lamp(k, A.rear.p, 3.0);
  lamp(k, C.rear.p, 0.7);
  lamp(k, D.wing.p, 3.3, 2600);
  lamp(k, C.front.r, 2.7);

  k.planter(-30.2, 11.76, 0.12, 1.0, 0.4, 0.5, r);
  k.planter(-18.95, 11.76, 0.12, 0.9, 0.4, 0.45, r);
  k.box(-17.35, 0.12, 11.56, -16.65, 0.58, 11.98, 0x5a4a34, STYLE.wood);
  k.box(-17.25, 0.58, 11.6, -16.8, 0.98, 11.98, 0x66563c, STYLE.wood);
  const blooms = [0x4a5a26, 0x8a3a4a, 0x9a7a2a, 0x3a4a22, 0x8a5a2a];
  for (const z of [13.3, 14.55, 19.3]) k.planter(-11.77, z, 0.12, 0.4, 1.0, 0.55, r, 0x4a3a2c, blooms);
}

function lotBR(k, env) {
  const { art, kelvin, L, lamp, neonPink } = env;
  const m = MAPS.br;
  const r = env.rng.fork('br');
  const P = m.pt;

  const E = terrace(k, m, r, -31, -26.6, {
    end: true,
    gable: 'windows',
    wall: { color: 0x6e3c32, style: STYLE.tile, p: 1, roof: 0x45433f, roofStyle: STYLE.gravel },
    rear: 9.0,
    gh: 3.8,
    floors: 2,
    fh: 2.6,
    frame: 0x24201e,
    roofs: [0, 1],
    win: { w: 1.0, h: 1.45, cols: 3, cross: true, lit: 0.38, box: 0.25 },
    plaza: { room: art.rooms.dining, glow: kelvin(2250, 1.2), frame: 0x4a1e16, fascia: 0x2a100c, sign: { r: L('GOLDEN CARP', { font: FONT.SLAB }), cap: 0.3, color: kelvin(2400, 2.0) }, signLamps: kelvin(2400, 6), fake: [0.9], spill: kelvin(2250, 0.11) },
    road: { room: art.rooms.cobbler, glow: kelvin(2600, 0.85), frame: 0x3a2c20, fascia: 0x241a12, sign: { r: L('KEYS & HEELS', { font: FONT.SANS }), cap: 0.26, color: kelvin(2800, 1.5) }, fake: [3.5], step: true, spill: kelvin(2600, 0.08) },
  });
  let q = P(-28.9, 21.3);
  k.tank(q[0], q[1], 9.0, 1.0, 1.5);
  q = P(-30.3, 23.2);
  k.vent(q[0], q[1], 9.0, 0.6);
  k.fireEscape(E.rear.g, 1.0, 4.6, [3.75, 6.35], 0.75);
  k.fbox(E.rear.g, 1.2, 1.24, 7.3, 9.45, 0.3, 0.34, DARK, STYLE.metal);
  k.fbox(E.rear.g, 1.6, 1.64, 7.3, 9.45, 0.3, 0.34, DARK, STYLE.metal);
  for (let y = 7.5; y < 9.4; y += 0.3) k.fbox(E.rear.g, 1.22, 1.62, y, y + 0.03, 0.3, 0.34, DARK, STYLE.metal);
  k.esphere(k.X(E.rear.p, 0.45, 0.45), 3.1, k.Z(E.rear.p, 0.45, 0.45), 0.17, env.lantern, 0, 0, 0.22);
  k.fbox(E.rear.p, 0.43, 0.47, 3.4, 3.44, 0, 0.5, DARK, STYLE.metal);
  k.fbox(E.rear.p, 0.44, 0.46, 3.3, 3.4, 0.44, 0.46, DARK, STYLE.metal);

  const F = terrace(k, m, r, -26.6, -23.4, {
    rearTop: false,
    parapet: 0,
    wall: { color: 0x7c7a72, style: STYLE.panel, roof: 0x4a4a48, roofStyle: STYLE.membrane },
    rear: 10.1,
    gh: 3.8,
    floors: 2,
    fh: 2.7,
    frame: 0x34363a,
    roofs: [3, 2],
    win: { w: 2.0, h: 1.5, cols: 1, bars: 2, lit: 0.5 },
    plaza: { room: art.rooms.tea, glow: kelvin(2400, 1.05), frame: 0x32302c, fascia: 0x1e1c1a, sign: { r: L('TEA & TONIC', { font: FONT.SERIF }), cap: 0.26, color: kelvin(2600, 1.7) }, fake: [2.45], spill: kelvin(2400, 0.09) },
    road: { shutter: 0x70706a, frame: 0x32302c, fascia: 0x2a2826, sign: { r: L('ARNO & SON', { font: FONT.SLAB }), cap: 0.26, color: 0xa89f88, paint: true } },
  });
  k.shedRoof(F.rear.p, 24 - REAR, 10.1, 11.55, 0x4c5054, 0x7c7a72, STYLE.panel, 0);
  k.windowAt(F.rear.p, 0.5, F.rear.p.w - 0.5, 10.35, 11.05, { rng: r, frame: 0x34363a, bars: 2, lit: 1, gain: 0.7 });

  const G = terrace(k, m, r, -23.4, -18.3, {
    wall: { color: 0x8e8c84, style: STYLE.tile, roof: 0x4a4846, roofStyle: STYLE.gravel },
    rear: 9.4,
    gh: 4.1,
    floors: 2,
    fh: 2.65,
    frame: 0x3a3c40,
    roofs: [2, 0],
    win: { w: 1.05, h: 1.5, cols: 3, lit: 0.4, ac: 0.35 },
    plaza: { room: art.rooms.bakery, glow: kelvin(2450, 1.3), frame: 0x5a4226, fascia: 0x3a2a18, fasciaH: 0.5, head: 2.86, sign: { r: L("MILO'S BREAD", { font: FONT.SERIF }), cap: 0.3, color: kelvin(2600, 1.9) }, awning: { depth: 1.2, c1: 0x9a7a3a, c2: 0x9a927e }, spill: kelvin(2450, 0.13) },
    road: { room: art.rooms.bar, glow: kelvin(2150, 0.95), frame: 0x1e1a1c, fascia: 0x121012, sign: { r: L('Bar Peony', { font: FONT.SCRIPT, weight: 400 }), cap: 0.3, color: neonPink }, spill: kelvin(2150, 0.08) },
  });
  const bh = m.rect(-22.8, 19.0, -20.9, 21.2);
  k.bulkhead(bh[0], bh[1], bh[2], bh[3], 9.4, 2.2, 0x8e8c84, STYLE.tile, m.side.p);
  q = P(-19.6, 20.0);
  k.acRoof(q[0], q[1], 9.4, 1.0, 0.8, 0.7);
  q = P(-19.6, 21.5);
  k.acRoof(q[0], q[1], 9.4, 1.0, 0.8, 0.7);
  q = P(-22.6, 23.0);
  k.dish(q[0], q[1], 9.4, 0.8);
  q = P(-19.2, 23.2);
  k.antenna(q[0], q[1], 9.4, 3.4);

  const H = corner(k, m, r, {
    wall: { color: 0x7a5a4a, style: STYLE.brick, roof: 0x44423e, roofStyle: STYLE.gravel },
    wall2: { color: 0x84827a, style: STYLE.plain, roof: 0x4a4a48, roofStyle: STYLE.membrane },
    frame: 0x2c2826,
    sideFrom: 1.3,
    plaza: { room: art.rooms.photo, glow: kelvin(2700, 1.05), frame: 0x2a2c30, fascia: 0x1a1c20, sign: { r: L('IRIS PHOTO', { font: FONT.SANS }), cap: 0.3, color: kelvin(3000, 1.7) }, spill: kelvin(2700, 0.11) },
    plazaSide: { room: art.rooms.photo, glow: kelvin(2700, 0.95), frame: 0x2a2c30, fascia: 0x1a1c20, spill: kelvin(2700, 0.08) },
    inner: { room: art.rooms.candy, glow: kelvin(2500, 1.25), frame: 0x6a2a24, fascia: 0x3a1614, fasciaH: 0.46, sign: { r: L('POP & CANDY', { font: FONT.HEAVY }), cap: 0.3, color: kelvin(2500, 1.9) }, awning: { depth: 1.1, c1: 0x8a2e26, c2: 0x9a927e }, spill: kelvin(2500, 0.12) },
    innerSide: { room: art.rooms.candy, glow: kelvin(2500, 1.1), frame: 0x6a2a24, fascia: 0x3a1614, fasciaH: 0.46, spill: kelvin(2500, 0.08) },
    road: { shutter: 0x6a6660, frame: 0x6a2a24, fascia: 0x3a1614, fasciaH: 0.46 },
  });
  k.vendor(H.wing.i, 0.65, kelvin(3000, 0.9));

  lamp(k, F.rear.p, 1.2);
  lamp(k, H.wing.p, 5.4, 2600);
  lamp(k, G.front.r, 3.4, 2200, 56);

  k.planter(11.76, -30.3, 0.12, 0.4, 1.0, 0.5, r);
  k.aboard(11.75, -22.6, false, 0x2a2420);
  k.planter(11.76, -16.4, 0.12, 0.4, 1.1, 0.45, r);
  k.planter(13.4, -11.76, 0.12, 1.0, 0.4, 0.5, r);
  for (const x of [15.2, 15.75]) {
    k.cyl(x, 0.12 + 0.4, -11.75, 0.035, 0.8, 0x8a2e26, { seg: 6 }, STYLE.metal);
    k.box(x - 0.12, 0.9, -11.87, x + 0.12, 1.06, -11.63, 0x8a2e26, STYLE.metal);
    k.esphere(x, 1.22, -11.75, 0.16, kelvin(2500, 0.9));
  }
  k.aboard(14.45, -11.75, true, 0x3a1614);
}

function landmark(k, env) {
  const { art, kelvin, L, TONE, lights, neonRed } = env;
  const r = env.rng.fork('bl');
  const stone = { color: 0x8a8478, style: STYLE.panel, roof: 0x4a4846, roofStyle: STYLE.membrane };
  const brick = { color: 0x6a4a3e, style: STYLE.brick, roof: 0x45423e, roofStyle: STYLE.gravel };
  const tower = { color: 0x8c867a, style: STYLE.tile, p: 1, roof: 0x45423e, roofStyle: STYLE.gravel };
  const trim = 0x6c675c;
  const blk = (x0, z0, x1, z1, top, ext, o) => {
    if (ext) k.block(x0, z0, x1, z1, BASE, SPLIT, { ...o, sides: ext, top: false });
    return k.block(x0, z0, x1, z1, SPLIT, top, o);
  };
  const pS = blk(-31, -14.7, -12, -12, 4.0, 'swe', stone);
  const pE = blk(-14.7, -31, -12, -14.7, 4.0, 'en', stone);
  const mS = blk(-31, -18.4, -14.7, -14.7, 5.5, 'w', stone);
  const mE = blk(-18.4, -31, -14.7, -18.4, 5.5, 'n', stone);
  const hA = blk(-25.5, -31, -18.4, -18.4, 10.9, 'n', brick);
  const hB = blk(-31, -25.5, -25.5, -18.4, 10.9, 'w', brick);
  const sh = blk(-31, -31, -25.5, -25.5, 21.0, 'nw', tower);
  const capS = capOf(stone);
  const capB = { ...capOf(brick), coping: trim };
  k.parapet(pS, 0.45, { ...capS, sides: 'swe' });
  k.parapet(pE, 0.45, { ...capS, sides: 'en' });
  k.parapet(mS, 0.45, { ...capS, sides: 'swe' });
  k.parapet(mE, 0.45, { ...capS, sides: 'en' });
  k.parapet(hA, 0.5, { ...capB, sides: 'nes' });
  k.parapet(hB, 0.5, { ...capB, sides: 'ws' });

  const fS = makeFrame(-31, -12, 0, 1, 19);
  const fE = makeFrame(-12, -12, 1, 0, 19);
  const fH = makeFrame(-31, -18.4, 0, 1, 12.6);
  const fP = makeFrame(-18.4, -18.4, 1, 0, 12.6);
  const brass = 0x6a5830;

  k.shop(fS, 2.8, 11.2, { gh: 3.12, head: 2.5, fascia: null, transom: false, room: art.rooms.foyer, glow: kelvin(2350, 1.35), frame: brass, pier: 0x5c574e, spill: kelvin(2350, 0.14), spillDepth: 3.0, doorSign: { r: L('TICKETS', { font: FONT.SLAB }), cap: 0.16, color: kelvin(2500, 1.6) } });
  for (const [s, i] of [[0.95, 4], [2.05, 5], [11.95, 6], [13.05, 7]]) k.poster(fS, s, 0.95, 0.95, art.posters[i], kelvin(2800, 0.65));
  const barShop = { gh: 4.0, room: art.rooms.bar, glow: kelvin(2200, 1.1), frame: 0x2a1c16, fascia: 0x1a1210, spill: kelvin(2200, 0.1) };
  k.shop(fS, 13.9, 19, { ...barShop, sign: { r: L('BAR VESPER', { font: FONT.SERIF }), cap: 0.3, color: kelvin(2300, 1.9) } });
  k.shop(fE, 0, 6.6, barShop);
  k.shop(fE, 6.6, 13.6, { gh: 4.0, room: art.rooms.lobby, glow: kelvin(2500, 1.2), frame: brass, fascia: 0x1c1816, sign: { r: L('VESPER', { font: FONT.SERIF, spacing: 6 }), cap: 0.28, color: kelvin(2600, 1.8), at: 11.5 }, spill: kelvin(2500, 0.12) });
  k.shop(fE, 13.6, 19, { gh: 4.0, shutter: 0x66686a, frame: 0x34322e, fascia: 0x2a2826, fake: [17.6] });

  const m0 = 1.4;
  const m1 = 13.0;
  const my0 = 3.18;
  const my1 = 4.36;
  const md = 1.42;
  k.fbox(fS, m0, m1, my0, my1, 0, md, 0x241c1a, STYLE.metal);
  const boardInk = { font: FONT.SLAB, px: 56, bg: '#f4e4bc', color: '#241814', width: 430 };
  const board = kelvin(2800, 0.9);
  k.fglow(fS, 1.6, 5.1, 3.3, 4.24, md + 0.012, L('NOW SHOWING\nTHE LAST TRAM', boardInk), board);
  k.fglow(fS, 9.3, 12.8, 3.3, 4.24, md + 0.012, L('LATE SHOW\nMIDNIGHT ORCHARD', boardInk), board);
  k.sign(fS, 7.2, 3.77, L('VESPER', { font: FONT.HEAVY, px: 128, scale: 0.8, spacing: 8 }), 0.5, kelvin(2300, 2.4), { d: md + 0.012 });
  const bulb = kelvin(2500, 7);
  const nb = Math.round((m1 - m0) / 0.29);
  for (let i = 0; i <= nb; i++) {
    const s = m0 + 0.05 + ((m1 - m0 - 0.1) * i) / nb;
    k.febox(fS, s - 0.04, s + 0.04, my1 - 0.1, my1 - 0.02, md, md + 0.07, bulb, 1, i * 0.25);
    k.febox(fS, s - 0.04, s + 0.04, my0 + 0.02, my0 + 0.1, md, md + 0.07, bulb, 1, i * 0.25 + 0.5);
  }
  const sideL = makeFrame(k.X(fS, m0 - 0.012, 0), k.Z(fS, m0 - 0.012, 0), -fS.tx, -fS.tz, md);
  const sideR = makeFrame(k.X(fS, m1 + 0.012, md), k.Z(fS, m1 + 0.012, md), fS.tx, fS.tz, md);
  for (const f of [sideL, sideR]) {
    k.fglow(f, 0.14, md - 0.14, 3.3, 4.24, 0, L(f === sideL ? 'OPEN\nLATE' : 'ALL\nNIGHT', { ...boardInk, width: 150 }), board);
    for (let i = 0; i < 5; i++) {
      const s = 0.1 + ((md - 0.2) * i) / 4;
      k.febox(f, s - 0.04, s + 0.04, my1 - 0.1, my1 - 0.02, 0, 0.07, bulb, 1, i * 0.25);
      k.febox(f, s - 0.04, s + 0.04, my0 + 0.02, my0 + 0.1, 0, 0.07, bulb, 1, i * 0.25 + 0.5);
    }
  }
  k.hquad(k.glow, fS, m0 + 0.15, m1 - 0.15, 0.12, md - 0.12, my0 - 0.005, art.white, kelvin(2500, 0.5), true);
  for (let i = 0; i < 20; i++) {
    for (const d of [0.36, 0.72, 1.08]) {
      const s = m0 + 0.4 + ((m1 - m0 - 0.8) * i) / 19;
      k.febox(fS, s - 0.045, s + 0.045, my0 - 0.08, my0 - 0.006, d - 0.045, d + 0.045, kelvin(2500, 6));
    }
  }
  lights.push({ x: -27, y: 3.02, z: -10.5, color: kelvin(2500), intensity: 70, cutoff: 10 });
  lights.push({ x: -21, y: 3.02, z: -10.5, color: kelvin(2500), intensity: 70, cutoff: 10 });

  k.fbox(fE, 6.5, 9.5, 3.02, 3.26, 0, 1.45, 0x241c1a, STYLE.metal);
  k.hquad(k.glow, fE, 6.62, 9.38, 0.1, 1.35, 3.015, art.white, kelvin(2600, 0.55), true);
  k.sign(fE, 8.0, 3.62, L('HOTEL', { font: FONT.SERIF, px: 96, scale: 0.8, spacing: 6 }), 0.42, kelvin(2700, 2.2), { d: 1.4 });
  for (const s of [6.56, 9.44]) k.fquad(fE, [s, 3.26, 1.38], [s, 3.26, 1.42], [s, 3.9, 0.02], [s, 3.9, 0.0], [s < 8 ? -1 : 1, 0, 0], DARK, STYLE.metal);
  lights.push({ x: -10.5, y: 3.0, z: -20, color: kelvin(2600), intensity: 60, cutoff: 9.5 });

  k.sign(fH, 6.3, 8.55, L('CINEMA', { font: FONT.HEAVY, px: 128, scale: 0.8, spacing: 6 }), 1.6, kelvin(2200, 1.7), { d: 0.06 });
  for (let i = 0; i < 4; i++) k.poster(fP, 1.85 + i * 2.97, 6.7, 2.2, art.posters[i], kelvin(2800, 0.6));
  const pil = shade(brick.color, 0.88);
  for (const s of [0.35, 12.25]) k.fbox(fH, s - 0.3, s + 0.3, 5.5, 10.9, 0, 0.1, pil, STYLE.brick);
  for (const s of [0.28, 3.335, 6.3, 9.265, 12.32]) k.fbox(fP, s - 0.22, s + 0.22, 5.5, 10.9, 0, 0.1, pil, STYLE.brick);
  for (const f of [hA.n, hB.w]) {
    for (let s = 0.3; s < f.w; s += (f.w - 0.6) / 2) k.fbox(f, s - 0.25, s + 0.25, BASE, 10.9, 0, 0.1, pil, STYLE.brick);
    k.fbox(f, 0, f.w, 10.35, 10.5, 0, 0.07, trim);
  }
  k.fbox(fH, 0, 12.6, 10.35, 10.5, 0, 0.07, trim);
  k.fbox(fP, 0, 12.6, 10.35, 10.5, 0, 0.07, trim);

  k.box(-31.12, 21.0, -31.12, -25.38, 21.3, -25.38, trim);
  k.box(-30.6, 21.3, -30.6, -25.9, 23.0, -25.9, tower.color, STYLE.tile, 1);
  const stage = framesOf(-30.6, -30.6, -25.9, -25.9);
  for (const side of 'nsew') {
    const f = stage[side];
    k.fglow(f, f.w / 2 - 0.76, f.w / 2 + 0.76, 21.38, 22.9, 0.02, art.clock, kelvin(2800, 0.95));
  }
  k.box(-30.85, 23.0, -30.85, -25.65, 23.12, -25.65, trim);
  k.pyramid(-30.85, -30.85, -25.65, -25.65, 23.12, 24.0, 0x3c4a44, STYLE.metal);
  k.post(-28.25, -28.25, 23.9, 26.25, 0.05);
  k.esphere(-28.25, 26.36, -28.25, 0.14, TONE.signalRed.clone().multiplyScalar(7), 2, 0);

  const letters = [...'VESPER'].map((ch) => L(ch, { font: FONT.HEAVY, px: 128, scale: 0.95, pad: 8 }));
  for (const [f, s0, s1] of [[sh.s, 3.7, 5.3], [sh.e, 0.2, 1.8]]) {
    k.fbox(f, s0, s1, 11.5, 21.0, 0, 0.28, 0x1c1a1e, STYLE.metal);
    k.stack(f, (s0 + s1) / 2, 11.62, 20.88, letters, kelvin(2600, 2.4), 0.295);
    k.febox(f, s0 + 0.06, s0 + 0.12, 11.65, 20.85, 0.28, 0.33, neonRed, 3, 0.2);
    k.febox(f, s1 - 0.12, s1 - 0.06, 11.65, 20.85, 0.28, 0.33, neonRed, 3, 0.7);
  }
  const tw = { rng: r, frame: 0x3a3630, w: 0.95, h: 1.3, hood: trim, lit: 0.42 };
  k.windows(sh.s, 0.45, 3.45, 11.5, 4, 2.35, { ...tw, cols: 2 });
  k.windows(sh.e, 2.05, 5.05, 11.5, 4, 2.35, { ...tw, cols: 2 });
  k.windows(sh.n, 0.5, 5.0, 4.45, 7, 2.35, { ...tw, cols: 3 });
  k.windows(sh.w, 0.5, 5.0, 4.45, 7, 2.35, { ...tw, cols: 3 });
  for (const f of [sh.n, sh.w]) {
    k.fbox(f, 0, 0.4, BASE, 21.0, 0, 0.09, trim);
    k.fbox(f, f.w - 0.4, f.w, BASE, 21.0, 0, 0.09, trim);
  }
  k.fbox(sh.s, 0, 0.4, 11.4, 21.0, 0, 0.09, trim);
  k.fbox(sh.e, sh.e.w - 0.4, sh.e.w, 11.4, 21.0, 0, 0.09, trim);

  const upper = { rng: r, frame: 0x3a3630, lit: 0.3, bars: 1 };
  for (const [f, from, to] of [[mS.s, 0.8, 15.5], [mE.e, 0.8, 11.9]]) {
    const n = Math.round((to - from) / 2.1);
    for (let j = 0; j < n; j++) {
      const c = from + ((to - from) * (j + 0.5)) / n;
      k.windowAt(f, c - 0.6, c + 0.6, 4.66, 5.2, upper);
    }
  }

  k.fireEscape(hA.n, 1.2, 5.6, [3.3, 6.1, 8.9], 0.72);
  for (const y of [3.3, 6.1, 8.9]) k.fbox(hA.n, 1.7, 2.6, y, y + 2.0, 0, 0.04, 0x3a3632, STYLE.metal);
  for (const [f, s] of [[hB.w, 3.6], [mE.n, 1.8], [sh.w, 2.75]]) {
    k.fbox(f, s - 0.5, s + 0.5, GROUND, 2.2, 0, 0.05, 0x3a3632, STYLE.metal);
    k.fbox(f, s - 0.58, s + 0.58, 2.2, 2.3, 0, 0.09, 0x2a2826);
    k.febox(f, s - 0.12, s + 0.12, 2.42, 2.49, 0.02, 0.16, kelvin(2400, 5));
    k.fpool(f, s - 1.3, s + 1.3, 0.05, 2.2, art.spill, kelvin(2400, 0.07));
  }
  k.pipe(pS.w, 1.35, BASE, 4.0);
  k.pipe(mS.w, 0.4, BASE, 5.5);
  k.pipe(hB.w, 6.6, BASE, 10.9);
  k.pipe(hA.n, 6.7, BASE, 10.9);
  k.pipe(pE.n, 1.35, BASE, 4.0);
  k.acWall(mS.w, 2.4, 2.9);
  k.acWall(mE.n, 0.7, 2.9);
  k.acWall(hB.w, 1.4, 2.9);

  const dim = kelvin(2350, 0.2);
  k.skylight(-26.2, -14.2, -22.2, -12.8, 4.0, dim);
  k.skylight(-14.2, -24.2, -12.8, -21.0, 4.0, dim);
  k.skylight(-17.6, -27.5, -15.6, -24.5, 5.5, kelvin(2350, 0.16));
  for (const x of [-29, -26.4, -21.5]) k.acRoof(x, -16.6, 5.5, 1.0, 0.8, 0.42);
  k.vent(-18.6, -16.4, 5.5, 0.32);
  k.vent(-16.6, -29.6, 5.5, 0.32);
  k.acRoof(-21.4, -22.6, 10.9, 1.7, 1.3, 0.88);
  k.acRoof(-21.4, -27.6, 10.9, 1.7, 1.3, 0.88);
  k.box(-23.6, 10.9, -29.4, -23.0, 11.42, -20.4, 0x7c7e80, STYLE.metal);
  k.box(-23.0, 10.9, -21.0, -20.6, 11.36, -20.4, 0x7c7e80, STYLE.metal);
  k.box(-29.6, 10.9, -22.8, -27.4, 11.3, -20.8, 0x5a5c5e, STYLE.metal);
  k.vent(-27.2, -24.0, 10.9, 0.6);
  k.vent(-30.0, -19.4, 10.9, 0.6);

  for (const x of [-25.1, -24.3, -23.5, -22.9]) {
    k.cyl(x, 0.12 + 0.46, -11.74, 0.028, 0.92, 0x8a7a3a, { seg: 6 }, STYLE.metal);
    k.sphere(x, 1.07, -11.74, 0.05, 0x8a7a3a, { seg: 6 }, STYLE.metal);
  }
  k.box(-25.1, 0.92, -11.755, -22.9, 0.97, -11.725, 0x6a1c1a);
  k.aboard(-29.6, -11.75, true, 0x2a2420);
  k.aboard(-18.7, -11.75, true, 0x2a2420);
  k.planter(-16.6, -11.76, 0.12, 1.4, 0.4, 0.5, r);
  k.planter(-14.2, -11.76, 0.12, 1.4, 0.4, 0.5, r);
  k.planter(-11.76, -21.85, 0.12, 0.42, 0.42, 0.6, r);
  k.planter(-11.76, -18.15, 0.12, 0.42, 0.42, 0.6, r);
  k.planter(-11.76, -15.6, 0.12, 0.4, 1.4, 0.5, r);
  k.planter(-11.76, -13.4, 0.12, 0.4, 1.4, 0.5, r);
}

export function buildLots(ctx, kits, art, rng) {
  const kelvin = ctx.palette.kelvin;
  const lights = [];
  const env = {
    art,
    rng,
    kelvin,
    lights,
    L: art.label,
    TONE: ctx.palette.TONE,
    neonRed: new Color().setRGB(1.0, 0.16, 0.05).multiplyScalar(2.4),
    neonPink: new Color().setRGB(1.0, 0.12, 0.42).multiplyScalar(2.2),
    lantern: new Color().setRGB(1.0, 0.2, 0.05).multiplyScalar(3.2),
    lamp(k, f, s, warm = 2350, intensity = 62) {
      k.armLamp(f, s, 3.07, 1.5, kelvin(warm, 7), 0.88);
      lights.push({ x: k.X(f, s, 1.5), y: 3.05, z: k.Z(f, s, 1.5), color: kelvin(warm), intensity, cutoff: 9.5 });
    },
  };
  lotFL(kits.fl, env);
  lotBR(kits.br, env);
  landmark(kits.bl, env);
  return lights;
}
