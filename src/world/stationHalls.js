import { BANKS, BLOCK, LEVEL, TAN_S, bankY } from '../config.js';

const O = BLOCK.over;

const COL = {
  tread: 0x8a8d91,
  riser: 0x5c5f63,
  kerb: 0x3d4044,
  steel: 0xaab1b8,
  bracket: 0x2b2e31,
  dark: 0x14161a,
  rod: 0x1d2024,
  door: 0x56636a,
  frame: 0x2b2e31,
};

export function buildHalls(ctx, kit) {
  const { palette, lights } = ctx;
  const fluoro = palette.TONE.fluoro;
  const lens = palette.kelvin(6500, 5);
  const strip = palette.kelvin(6500, 1.2);
  const blade = palette.kelvin(6500, 1.8);
  const count = { concourse: 0, line1: 0, line2: 0 };

  function light(zone, axis, a, y, l, intensity, cutoff, spot) {
    const spec = { zone, position: axis === 'z' ? [l, y, a] : [a, y, l], color: fluoro, intensity, cutoff, name: 'station' };
    if (spot) {
      spec.direction = [0, -1, 0];
      spec.angle = spot[0];
      spec.penumbra = spot[1];
    }
    lights.add(spec);
    count[zone]++;
  }

  function lumLine(axis, a0, a1, y, l, top, wall) {
    const g = kit.pen('glow', axis);
    const d = kit.pen('dark', axis);
    d.box(a0, y + 0.04, l - 0.03, a1, y + 0.08, l + 0.03, COL.dark);
    for (let a = a0; a < a1 - 0.4; a += 3.15) {
      const e = Math.min(a + 2.9, a1);
      g.box(a, y - 0.04, l - 0.06, e, y + 0.04, l + 0.06, lens);
      const mid = (a + e) / 2;
      if (wall === undefined) d.box(mid - 0.008, y + 0.08, l - 0.008, mid + 0.008, top, l + 0.008, COL.rod);
      else d.box(mid - 0.02, y + 0.045, Math.min(wall, l), mid + 0.02, y + 0.075, Math.max(wall, l), COL.rod);
    }
  }

  function drum(axis, a, l, y, top) {
    const g = kit.pen('glow', axis);
    const d = kit.pen('dark', axis);
    d.cylY(a, l, y + 0.05, y + 0.34, 0.26, COL.dark, 16);
    g.cylY(a, l, y, y + 0.05, 0.275, lens, 16);
    if (top - y > 0.4) d.cylY(a, l, y + 0.34, top, 0.014, COL.rod, 6);
  }

  function stairs(b) {
    const m = kit.pen('stairs.matte', b.axis);
    const s = kit.pen('stairs.steel', b.axis);
    const g = kit.pen('glow', b.axis);
    const d = kit.pen('dark', b.axis);
    const n = 36;
    const rise = b.rise / n;
    const going = b.run / n;
    const l0 = 27.4;
    const l1 = 29.35;
    const lip = 0.35 / TAN_S;
    const under = (a) => Math.max(b.botY, b.topY - 0.35 - (a - b.topA) * TAN_S);
    m.quad([b.topA - lip, b.topY, l0], [b.topA, b.topY, l0], [b.topA, b.topY, l1], [b.topA - lip, b.topY, l1], COL.tread, [0, 1, 0]);
    m.tri([b.topA - lip, b.topY, l1], [b.topA, b.topY, l1], [b.topA, under(b.topA), l1], COL.kerb, [0, 0, 1]);
    for (let k = 1; k <= n; k++) {
      const a0 = b.topA + (k - 1) * going;
      const a1 = a0 + going;
      const y0 = b.topY - (k - 1) * rise;
      const y1 = y0 - rise;
      m.quad([a0, y0, l0], [a0, y0, l1], [a0, y1, l1], [a0, y1, l0], COL.riser, [1, 0, 0]);
      g.box(a0 - 0.03, y0 - 0.014, 27.5, a0 + 0.005, y0 + 0.004, 29.25, strip);
      if (k === n) break;
      m.quad([a0, y1, l0], [a1, y1, l0], [a1, y1, l1], [a0, y1, l1], COL.tread, [0, 1, 0]);
      m.quad([a0, y1, l1], [a1, y1, l1], [a1, under(a1), l1], [a0, under(a0), l1], COL.kerb, [0, 0, 1]);
    }
    const k0 = 0.12 / TAN_S;
    for (const [la, lb] of [[27.4, 27.5], [29.25, 29.35]]) {
      m.profile([[b.topA, b.topY - 0.2], [b.topA, b.topY], [b.topA + k0, b.topY], [b.botA + k0, b.botY], [b.botA + k0, b.botY - 0.2]], la, lb, COL.kerb);
    }
    const hl = 27.56;
    const hy = 0.95;
    s.cylI(b.topA, b.topY + hy, b.botA, b.botY + hy, hl, 0.021, COL.steel, 8);
    s.cylA(b.topA - 0.3, b.topA, b.topY + hy, hl, 0.021, COL.steel, 8);
    s.cylA(b.botA, b.botA + 0.3, b.botY + hy, hl, 0.021, COL.steel, 8);
    s.cylY(b.topA - 0.3, hl, b.topY, b.topY + hy, 0.021, COL.steel, 8);
    s.cylY(b.botA + 0.3, hl, b.botY, b.botY + hy, 0.021, COL.steel, 8);
    g.cylI(b.topA + 1.9, bankY(b, b.topA + 1.9) + hy - 0.03, b.botA, b.botY + hy - 0.03, hl, 0.008, strip, 5);
    for (let a = b.topA + 2.2; a < b.botA; a += 1.2) {
      const y = bankY(b, a) + hy;
      m.box(a - 0.015, y - 0.07, 27.4, a + 0.015, y - 0.045, hl, COL.bracket);
      m.box(a - 0.012, y - 0.045, hl - 0.012, a + 0.012, y - 0.015, hl + 0.012, COL.bracket);
    }
    for (const f of [0.5, 2 / 3]) {
      const a = b.topA + b.run * f;
      const y = bankY(b, a);
      light('concourse', b.axis, a, y + 2.8, 30.2, 30, 8);
      d.box(a - 0.36, y + 2.16, 27.4, a + 0.36, y + 2.34, 27.43, COL.dark);
      g.box(a - 0.3, y + 2.2, 27.43, a + 0.3, y + 2.3, 27.47, lens);
    }
  }

  function enclosure(b, zone, aZero, aTall) {
    const t = kit.pen(`${zone}.tile`, b.axis);
    const s = kit.pen(`${zone}.steel`, b.axis);
    const m = kit.pen(`${zone}.matte`, b.axis);
    const fl = b.botY;
    const top = (a) => bankY(b, a) - 1.0;
    const out = Math.sign(aTall - aZero);
    for (const [la, lb] of [[29.35, 29.45], [31.7, 31.8]]) t.profile([[aZero, fl], [aTall, fl], [aTall, top(aTall)]], la, lb, 0xffffff);
    const inner = aTall - out * 0.1;
    t.box(Math.min(aTall, inner), fl, 29.45, Math.max(aTall, inner), top(inner), 31.7, 0xffffff);
    const face = aTall + out * 0.012;
    m.box(Math.min(aTall, face), fl + 0.02, 30.1, Math.max(aTall, face), fl + 2.02, 31.0, COL.door);
    const rim = aTall + out * 0.02;
    for (const l of [30.04, 31.0]) s.box(Math.min(aTall, rim), fl, l, Math.max(aTall, rim), fl + 2.08, l + 0.06, COL.frame);
    s.box(Math.min(aTall, rim), fl + 2.02, 30.04, Math.max(aTall, rim), fl + 2.08, 31.06, COL.frame);
    const knob = aTall + out * 0.05;
    s.box(Math.min(aTall, knob), fl + 1.0, 30.86, Math.max(aTall, knob), fl + 1.03, 30.96, COL.steel);
  }

  const cc = LEVEL.conc.ceil;
  for (const axis of ['x', 'z']) {
    lumLine(axis, -16.9, O, cc - 0.5, 31.75, cc);
    lumLine(axis, -16.9, O, cc - 0.5, 27.3, cc);
  }
  for (const a of [-16.6, -12.9, -8.8, -2.6, 3.6, 9.9, 16.2, 22.5]) light('concourse', 'x', a, cc - 1.0, 29.2, 28, 12);
  for (const a of [-16.6, -8.8, -3.2, 3.2, 11.7, 17.4, 23]) light('concourse', 'z', a, cc - 1.0, 29.2, 28, 12);
  light('concourse', 'x', 28.6, cc - 1.0, 28.6, 28, 12);
  stairs(BANKS.A);
  stairs(BANKS.B);

  const c1 = LEVEL.l1.ceil;
  lumLine('x', -17.4, O, c1 - 0.65, 27.56, c1, 27.4);
  lumLine('x', -14.9, 13.8, c1 - 1.4, 31.15, c1);
  for (const a of [-13, -6.6, -0.2, 6.2]) light('line1', 'x', a, c1 - 1.2, 29.6, 72, 16, [1.45, 0.3]);
  for (const a of [11.2, 16.2, 21.2, 26.2, 31]) {
    light('line1', 'x', a, c1 - 0.3, 28.05, 78, 14, [0.5, 0.6]);
    drum('x', a, 28.05, c1 - 0.3, c1);
  }
  for (const a of [17.5, 23]) light('line1', 'x', a, Math.min(c1 - 0.25, bankY(BANKS.L1, a) + 3.4), 32.5, 90, 12, [0.5, 0.5]);
  light('line1', 'x', -21.5, LEVEL.l1.tunnelCeil - 0.7, 30.4, 26, 10);
  light('line1', 'x', -28.5, LEVEL.l1.tunnelCeil - 0.7, 30.4, 26, 10);
  enclosure(BANKS.L1, 'line1', 18.65, 23.2);

  const c2 = LEVEL.l2.ceil;
  const p2 = LEVEL.l2.plat;
  lumLine('z', -16.5, O, p2 + 4.6, 27.54, c2, 27.4);
  for (const a of [-13.5, -6.5]) {
    light('line2', 'z', a, c2 - 1.4, 29.7, 320, 28, [0.5, 0.5]);
    drum('z', a, 29.7, c2 - 1.4, c2);
  }
  for (const a of [0.5, 7.5, 14.5, 21.5]) {
    light('line2', 'z', a, c2 - 1.4, 28.95, 320, 28, [0.5, 0.5]);
    drum('z', a, 28.95, c2 - 1.4, c2);
  }
  for (const a of [-11.8, -6.6]) light('line2', 'z', a, -11.5, 33.5, 70, 12);
  for (const a of [25.6, 30.2]) {
    light('line2', 'z', a, LEVEL.l2.lowCeil - 0.3, 28.6, 62, 12, [0.5, 0.6]);
    drum('z', a, 28.6, LEVEL.l2.lowCeil - 0.3, LEVEL.l2.lowCeil);
  }
  for (const a of [3, 8.5, 14, 19.5, 25]) light('line2', 'z', a, Math.min(c2 - 0.25, bankY(BANKS.L2, a) + 3.6), 32.5, 110, 14, [0.5, 0.5]);
  light('line2', 'z', -20.5, LEVEL.l2.tunnelCeil - 0.7, 30.4, 26, 10);
  light('line2', 'z', -27.5, LEVEL.l2.tunnelCeil - 0.7, 30.4, 26, 10);
  const g2 = kit.pen('glow', 'z');
  for (let a = -10; a < 23; a += 7) g2.box(a - 0.05, p2 + 5.1, 27.4, a + 0.05, -8.4, 27.46, blade);
  enclosure(BANKS.L2, 'line2', 25.4, 19);

  return count;
}
