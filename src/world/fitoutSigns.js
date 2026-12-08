import { LEVEL } from '../config.js';
import { CASE, STEEL_DARK } from './fitoutKit.js';
import { SCREEN } from './fitoutArt.js';

const GAIN = 2.2;
const SIGN_H = 0.42;
const CLEAR = 2.65;

export function buildSigns(ctx, kit, art) {
  const S = art.slots;
  const count = { signs: 0, displays: 0 };

  function rods(w, a, c0, c1, top, ceil) {
    for (const c of [c0 + 0.25, c1 - 0.25]) w.cyl('steel', a, (top + ceil) / 2, c, 0.014, ceil - top, STEEL_DARK, 'y', 6);
  }

  function hung(w, a, c0, c1, bottom, ceil, front, back) {
    const cm = (c0 + c1) / 2;
    const len = c1 - c0;
    const y = bottom + SIGN_H / 2;
    w.box('paint', a, y, cm, 0.08, SIGN_H + 0.04, len + 0.04, CASE);
    if (front) w.face(front, a + 0.042, y, cm, 1, 0, len, SIGN_H, GAIN);
    if (back) w.face(back, a - 0.042, y, cm, -1, 0, len, SIGN_H, GAIN);
    rods(w, a, c0, c1, y + SIGN_H / 2 + 0.02, ceil);
    count.signs++;
  }

  function hungScreen(w, a, c0, c1, bottom, h, ceil, rect) {
    const cm = (c0 + c1) / 2;
    const len = c1 - c0;
    const y = bottom + h / 2;
    w.box('paint', a, y, cm, 0.09, h + 0.06, len + 0.06, CASE);
    w.screen(rect, a + 0.047, y, cm, 1, 0, len, h);
    w.screen(rect, a - 0.047, y, cm, -1, 0, len, h);
    rods(w, a, c0, c1, y + h / 2 + 0.03, ceil);
    count.displays++;
  }

  function wall(w, a, y, cWall, len, h, slot) {
    w.box('paint', a, y, cWall + 0.03, len + 0.04, h + 0.04, 0.06, CASE);
    w.face(slot, a, y, cWall + 0.063, 0, 1, len, h, GAIN);
    count.signs++;
  }

  function wallScreen(w, a, y, cWall, len, h, rect) {
    w.box('paint', a, y, cWall + 0.04, len + 0.07, h + 0.07, 0.08, CASE);
    w.screen(rect, a, y, cWall + 0.083, 0, 1, len, h);
    count.displays++;
  }

  function bracket(w, a, y, cWall, rect) {
    w.box('steel', a, y + 0.65, cWall + 1.12, 0.05, 0.06, 2.24, STEEL_DARK);
    for (const c of [cWall + 0.5, cWall + 1.8]) w.box('steel', a, y + 0.45, c, 0.03, 0.36, 0.03, STEEL_DARK);
    w.box('paint', a, y, cWall + 1.15, 0.09, 0.56, 2.06, CASE);
    w.screen(rect, a + 0.047, y, cWall + 1.15, 1, 0, 2.0, 0.5);
    w.screen(rect, a - 0.047, y, cWall + 1.15, -1, 0, 2.0, 0.5);
    count.displays++;
  }

  const F = kit.wing('concourse', false);
  const R = kit.wing('concourse', true);
  const cb = LEVEL.conc.floor + CLEAR;
  const cc = LEVEL.conc.ceil;
  hung(F, -14.6, 27.4, 31.8, cb, cc, S.exitA, S.lobbyL);
  hung(F, -6.2, 26.9, 31.3, cb, cc, S.exitA, S.trains);
  hung(F, 21.0, 26.8, 28.9, cb, cc, S.backF, S.cornF);
  hung(F, 30.6, 29.4, 31.8, cb, cc, S.down1, S.out1);
  hung(R, -14.6, 27.4, 31.8, cb, cc, S.exitB, S.lobbyR);
  hung(R, -6.2, 26.9, 31.3, cb, cc, S.exitB, S.trains);
  hung(R, -0.7, 29.4, 31.8, cb, cc, S.out2, S.down2);
  hung(R, 9.5, 26.8, 28.9, cb, cc, S.backR, S.cornR);
  hungScreen(F, -11.2, 29.85, 31.65, cb - 0.04, 0.9, cc, SCREEN.both);
  hungScreen(F, 8.0, 29.85, 31.65, cb - 0.04, 0.9, cc, SCREEN.both);
  hungScreen(R, -11.2, 29.85, 31.65, cb - 0.04, 0.9, cc, SCREEN.both);
  hungScreen(R, 14.0, 29.85, 31.65, cb - 0.04, 0.9, cc, SCREEN.both);

  const P1 = kit.wing('line1', false);
  const p1b = LEVEL.l1.plat + CLEAR;
  const p1c = LEVEL.l1.ceil;
  const f1 = LEVEL.l1.tunnelCeil + 0.85;
  hung(P1, 14.3, 29.4, 31.8, p1b, p1c, S.plat1, S.way1);
  hung(P1, -10.5, 29.5, 31.9, p1b, p1c, S.plat1, S.way1);
  hung(P1, 3.0, 29.5, 31.9, p1b, p1c, S.plat1, S.way1);
  hungScreen(P1, -4.0, 29.7, 31.7, p1b - 0.04, 0.5, p1c, SCREEN.row1);
  hungScreen(P1, 9.0, 29.7, 31.7, p1b - 0.04, 0.5, p1c, SCREEN.row1);
  wall(P1, -12.0, f1, 27.4, 3.4, 0.6, S.name1);
  wall(P1, -2.0, f1, 27.4, 4.0, 0.6, S.dir1);
  wall(P1, 4.6, f1, 27.4, 4.0, 0.6, S.wayR);
  wallScreen(P1, -7.2, f1, 27.4, 2.4, 0.6, SCREEN.row1);
  wallScreen(P1, 9.4, f1, 27.4, 2.4, 0.6, SCREEN.row1);
  for (const a of [-12.6, -1.0, 10.6]) wall(P1, a, LEVEL.l1.plat + 1.55, 24.0, 3.4, 0.6, S.name1);

  const P2 = kit.wing('line2', true);
  const f2 = LEVEL.l2.tunnelCeil + 0.55;
  wall(P2, 14.0, f2, 27.4, 3.4, 0.6, S.name2);
  wall(P2, 28.6, f2, 27.4, 3.4, 0.6, S.name2);
  wall(P2, 2.0, f2, 27.4, 4.0, 0.6, S.dir2);
  wall(P2, -7.6, f2, 27.4, 4.0, 0.6, S.wayL);
  wall(P2, 20.0, f2, 27.4, 4.0, 0.6, S.wayL);
  wallScreen(P2, -2.3, f2, 27.4, 2.4, 0.6, SCREEN.row2);
  wallScreen(P2, 6.6, f2, 27.4, 2.4, 0.6, SCREEN.row2);
  for (const a of [-9.6, 2.0, 13.6]) wall(P2, a, LEVEL.l2.plat + 1.55, 24.0, 3.4, 0.6, S.name2);
  bracket(P2, -5.0, LEVEL.l2.plat + 2.95, 27.4, SCREEN.row2);
  bracket(P2, 9.0, LEVEL.l2.plat + 2.95, 27.4, SCREEN.row2);
  hung(P2, 29.9, 29.4, 31.8, LEVEL.l2.plat + CLEAR, LEVEL.l2.lowCeil, S.way2, S.plat2);

  return count;
}
