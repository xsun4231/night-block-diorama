import { BLOCK, GATES, LEVEL, LINES } from '../config.js';
import { CASE, DARK, STEEL, STEEL_DARK, glassRun, hdr } from './fitoutKit.js';
import { SCREEN } from './fitoutArt.js';

const WALL = 25.5;
const FRAME = 0x242a31;

export function buildHall(ctx, kit, art) {
  const { palette, lights } = ctx;
  const S = art.slots;
  const y0 = LEVEL.conc.floor;
  const ceil = LEVEL.conc.ceil;
  const fluoro = palette.TONE.fluoro;
  const line1 = LINES.l1.color;
  const line2 = LINES.l2.color;
  const F = kit.wing('concourse', false);
  const R = kit.wing('concourse', true);
  let pieces = 0;

  function tvm(w, a, accent) {
    const c0 = WALL + 0.02;
    w.span('paint', a - 0.42, y0, c0, a + 0.42, y0 + 1.86, c0 + 0.5, 0xbfc7cd);
    w.span('paint', a - 0.37, y0 + 0.78, c0 + 0.5, a + 0.37, y0 + 1.76, c0 + 0.53, CASE);
    w.face(S.tvm, a - 0.1, y0 + 1.34, c0 + 0.533, 0, 1, 0.45, 0.36, 1.4);
    w.face(S.tickets, a, y0 + 1.66, c0 + 0.533, 0, 1, 0.6, 0.11, 2);
    w.span('steel', a + 0.19, y0 + 1.1, c0 + 0.53, a + 0.33, y0 + 1.5, c0 + 0.56, STEEL);
    w.lamp(a + 0.26, y0 + 1.4, c0 + 0.562, 0.08, 0.02, 0.006, hdr(palette.TONE.signalGreen, 2.5));
    w.span('paint', a - 0.3, y0 + 0.86, c0 + 0.53, a + 0.12, y0 + 1.0, c0 + 0.6, 0x0d1013);
    w.span('paint', a - 0.42, y0 + 0.3, c0 + 0.5, a + 0.42, y0 + 0.38, c0 + 0.506, accent);
    pieces++;
  }

  function booth(w, a) {
    const len = 2.6;
    const depth = 0.8;
    const c0 = WALL + 0.02;
    const cm = c0 + depth / 2;
    const cf = c0 + depth;
    w.span('paint', a - len / 2, y0, c0, a + len / 2, y0 + 1.0, cf, 0x4a535c);
    w.span('paint', a - len / 2, y0 + 0.2, cf, a + len / 2, y0 + 0.28, cf + 0.006, line2);
    w.span('steel', a - len / 2 - 0.03, y0 + 1.0, c0, a + len / 2 + 0.03, y0 + 1.04, cf + 0.05, STEEL);
    w.lamp(a, y0 + 1.66, c0 + 0.02, len - 0.2, 1.1, 0.02, hdr(fluoro, 0.42));
    for (const da of [-len / 2 + 0.03, len / 2 - 0.03]) {
      for (const c of [c0 + 0.03, cf - 0.03]) w.box('steel', a + da, y0 + 1.62, c, 0.05, 1.16, 0.05, STEEL_DARK);
      w.box('glass', a + da, y0 + 1.62, cm, 0.014, 1.16, depth - 0.1);
    }
    w.box('glass', a, y0 + 1.62, cf - 0.03, len - 0.1, 1.16, 0.014);
    w.span('paint', a - len / 2 - 0.05, y0 + 2.2, c0, a + len / 2 + 0.05, y0 + 2.5, cf + 0.03, CASE);
    w.face(S.info, a, y0 + 2.35, cf + 0.033, 0, 1, 1.6, 0.2, 2.2);
    w.lamp(a, y0 + 2.195, cm + 0.1, len - 0.4, 0.012, 0.12, hdr(fluoro, 2.4));
    w.box('paint', a - 0.45, y0 + 1.32, c0 + 0.36, 0.44, 0.56, 0.24, 0x1d2c40);
    w.ball('paint', a - 0.45, y0 + 1.73, c0 + 0.36, 0.115, 0xa9866b);
    w.box('paint', a + 0.4, y0 + 1.22, c0 + 0.52, 0.42, 0.3, 0.04, 0x0f1216);
    w.lamp(a + 0.4, y0 + 1.22, c0 + 0.497, 0.36, 0.24, 0.006, hdr(fluoro, 0.9));
    pieces++;
  }

  function vending(w, a, yb, slot, cBack, s) {
    const depth = 0.7;
    const cf = cBack + s * depth;
    w.span('paint', a - 0.47, yb, cBack, a + 0.47, yb + 1.9, cf, 0x1f252c);
    w.face(slot, a - 0.1, yb + 1.14, cf + s * 0.004, 0, s, 0.66, 1.3, 0.85);
    w.span('steel', a + 0.29, yb + 0.9, cf, a + 0.43, yb + 1.5, cf + s * 0.02, STEEL_DARK);
    w.lamp(a + 0.36, yb + 1.3, cf + s * 0.022, 0.08, 0.05, 0.006, hdr(fluoro, 2.2));
    w.span('paint', a - 0.4, yb + 0.2, cf, a + 0.2, yb + 0.4, cf + s * 0.012, 0x0b0d10);
    pieces++;
  }

  function bench(w, a, yb, cBack, s, len = 1.8) {
    const depth = 0.44;
    const cm = cBack + s * (0.07 + depth / 2);
    for (const da of [-len / 2 + 0.2, len / 2 - 0.2]) {
      w.box('steel', a + da, yb + 0.21, cm, 0.05, 0.42, depth - 0.1, STEEL_DARK);
      w.box('steel', a + da, yb + 0.66, cBack + s * 0.05, 0.04, 0.5, 0.04, STEEL_DARK);
    }
    w.box('steel', a, yb + 0.44, cm, len, 0.04, depth, STEEL);
    w.box('steel', a, yb + 0.8, cBack + s * 0.05, len, 0.28, 0.03, STEEL);
    pieces++;
  }

  function bin(w, a, yb, c) {
    w.cyl('steel', a, yb + 0.4, c, 0.19, 0.8, STEEL, 'y', 12);
    w.cyl('paint', a, yb + 0.82, c, 0.2, 0.05, DARK, 'y', 12);
    pieces++;
  }

  function poster(w, a, slot) {
    w.span('paint', a - 0.53, y0 + 0.95, WALL, a + 0.53, y0 + 2.51, WALL + 0.07, FRAME);
    w.face(slot, a, y0 + 1.73, WALL + 0.073, 0, 1, 0.96, 1.46, 0.6);
    pieces++;
  }

  function mapBox(w, a) {
    w.span('paint', a - 1.03, y0 + 0.95, WALL, a + 1.03, y0 + 2.41, WALL + 0.07, FRAME);
    w.face(S.map, a, y0 + 1.68, WALL + 0.073, 0, 1, 1.96, 1.35, 0.65);
    pieces++;
  }

  function clock(w, a) {
    w.span('paint', a - 0.5, y0 + 2.72, WALL, a + 0.5, y0 + 3.02, WALL + 0.06, CASE);
    w.screen(SCREEN.clock, a, y0 + 2.87, WALL + 0.063, 0, 1, 0.9, 0.225);
    pieces++;
  }

  function help(w, a) {
    w.span('paint', a - 0.17, y0, WALL, a + 0.17, y0 + 1.9, WALL + 0.14, 0x1b3d63);
    w.face(S.help, a, y0 + 1.55, WALL + 0.143, 0, 1, 0.28, 0.14, 2);
    w.span('steel', a - 0.09, y0 + 1.05, WALL + 0.14, a + 0.09, y0 + 1.35, WALL + 0.16, STEEL);
    w.lamp(a, y0 + 1.97, WALL + 0.07, 0.12, 0.12, 0.12, hdr(0x2f6bff, 5));
    pieces++;
  }

  function hose(w, a) {
    w.span('paint', a - 0.36, y0 + 0.6, WALL, a + 0.36, y0 + 1.5, WALL + 0.1, 0x8c2a22);
    w.span('glass', a - 0.26, y0 + 0.72, WALL + 0.1, a + 0.26, y0 + 1.38, WALL + 0.108);
    pieces++;
  }

  function cctv(w, a, c) {
    w.ball('paint', a, ceil - 0.01, c, 0.1, 0x0e1114);
    pieces++;
  }

  function route(w, a0, a1, c) {
    w.span('paint', a0, y0 - 0.02, c - 0.15, a1, y0 + 0.008, c + 0.15, 0xa8923a);
    for (const a of [a0, a1]) w.span('paint', a - 0.3, y0 - 0.02, c - 0.45, a + 0.3, y0 + 0.009, c + 0.45, 0xa8923a);
  }

  function spot(zone, w, a, y, c, intensity, cutoff, angle) {
    lights.add({ zone, position: w.pt(a, y, c), color: fluoro, intensity, cutoff, direction: [0, -1, 0], angle, penumbra: 0.6, name: 'fitout' });
  }

  for (const a of [-17.6, -16.65, -15.7]) tvm(F, a, line1);
  booth(F, -13.2);
  bin(F, -11.45, y0, WALL + 0.35);
  clock(F, -16.65);
  bin(F, -5.6, y0, WALL + 0.35);
  bench(F, -3.0, y0, WALL + 0.03, 1, 2.4);
  [-4.2, -3.0, -1.8].forEach((a, i) => poster(F, a, S[`poster${i}`]));
  vending(F, 0.6, y0, S.vend0, WALL + 0.02, 1);
  vending(F, 1.62, y0, S.vend1, WALL + 0.02, 1);
  help(F, 3.0);
  bench(F, 5.5, y0, WALL + 0.03, 1);
  clock(F, 5.5);
  poster(F, 4.9, S.poster3);
  poster(F, 6.1, S.poster1);
  mapBox(F, 10.0);
  bin(F, 11.6, y0, WALL + 0.35);
  bench(F, 14.0, y0, WALL + 0.03, 1);
  poster(F, 13.4, S.poster2);
  poster(F, 14.6, S.poster0);
  vending(F, 17.2, y0, S.vend1, WALL + 0.02, 1);
  hose(F, 19.0);
  bench(F, 21.5, y0, WALL + 0.03, 1);
  poster(F, 21.5, S.poster3);
  bin(F, 23.5, y0, WALL + 0.35);
  route(F, -14.8, GATES.A.at - 1.4, GATES.A.lanes[4]);

  for (const a of [-17.6, -16.65]) tvm(R, a, line2);
  clock(R, -17.1);
  mapBox(R, -14.6);
  help(R, -13.1);
  vending(R, -12.1, y0, S.vend0, WALL + 0.02, 1);
  bin(R, -5.6, y0, WALL + 0.35);
  bench(R, -3.6, y0, WALL + 0.03, 1);
  poster(R, -4.2, S.poster1);
  poster(R, -3.0, S.poster2);
  vending(R, -1.0, y0, S.vend1, WALL + 0.02, 1);
  vending(R, 0.02, y0, S.vend0, WALL + 0.02, 1);
  bench(R, 2.6, y0, WALL + 0.03, 1);
  poster(R, 2.0, S.poster0);
  poster(R, 3.2, S.poster3);
  hose(R, 5.0);
  bench(R, 8.1, y0, WALL + 0.03, 1);
  poster(R, 7.5, S.poster2);
  poster(R, 8.7, S.poster1);
  vending(R, 11.5, y0, S.vend1, WALL + 0.02, 1);
  help(R, 13.2);
  bench(R, 15.5, y0, WALL + 0.03, 1);
  poster(R, 14.9, S.poster3);
  poster(R, 16.1, S.poster0);
  clock(R, 18.4);
  bench(R, 20.6, y0, WALL + 0.03, 1);
  poster(R, 20.6, S.poster1);
  bin(R, 23.5, y0, WALL + 0.35);
  route(R, -14.8, GATES.B.at - 1.4, GATES.B.lanes[1]);

  for (const w of [F, R]) {
    for (const c of [27.2, 29.8]) cctv(w, -9.9, c);
    cctv(w, -15.5, 28.6);
    cctv(w, 12.0, 28.6);
  }

  const over = BLOCK.over;
  const stop = BLOCK.half - 0.08;
  glassRun(F, 23.05, 29.25, 27.5, 29.25, y0, { pitch: 1.5 });
  glassRun(F, 23.1, 29.3, 23.1, over, y0, { pitch: 1.3, stop });
  glassRun(R, 2.5, 29.25, 7.0, 29.25, y0, { pitch: 1.5 });
  glassRun(R, 6.95, 29.3, 6.95, over, y0, { pitch: 1.3, stop });

  spot('concourse', F, GATES.A.at, ceil - 0.3, 28.5, 24, 7, 1.0);
  spot('concourse', R, GATES.B.at, ceil - 0.3, 28.5, 24, 7, 1.0);
  spot('concourse', F, -15.4, ceil - 0.5, 26.9, 16, 6, 0.95);
  spot('concourse', R, -15.4, ceil - 0.5, 26.9, 16, 6, 0.95);

  const P = kit.wing('line1', false);
  const yp = LEVEL.l1.plat;
  bin(P, 24.4, yp, 28.85);
  vending(P, 25.4, yp, S.vend0, 28.45, 1);
  vending(P, 26.42, yp, S.vend1, 28.45, 1);
  bench(P, 28.2, yp, 28.5, 1);
  bench(P, 30.6, yp, 28.5, 1);
  spot('line1', P, 25.9, LEVEL.l1.ceil - 0.35, 28.85, 60, 9, 0.5);
  spot('line1', P, 29.4, LEVEL.l1.ceil - 0.35, 28.85, 60, 9, 0.5);

  return { pieces };
}
