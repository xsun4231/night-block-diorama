import { FIELD, FLAG, LOOK_STRIDE, lookIndex } from './peopleLook.js';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const ROW_POSE = [0, 0, 0, 0, 0, 0, 0.25, 0.5, 0.75, 1];

export function createDemo(ctx, looks) {
  const { BANKS, LEVEL, T, bankY, walkY } = ctx.config;
  const mod = ctx.timetable.mod;
  const fieldOf = (seed, field) => looks[lookIndex(seed) * LOOK_STRIDE + field];
  const wants = [
    (f) => f === 0,
    (f) => (f & FLAG.backpack) !== 0,
    (f) => (f & FLAG.bag) !== 0,
    (f) => (f & FLAG.hat) !== 0,
    (f) => (f & FLAG.scarf) !== 0,
    (f) => (f & FLAG.skirt) !== 0,
    (f) => (f & FLAG.shortSleeves) !== 0,
    (f, hem) => hem > 0.6 && (f & FLAG.skirt) === 0,
    (f) => (f & FLAG.hat) !== 0 && (f & FLAG.scarf) !== 0,
    (f) => (f & FLAG.backpack) !== 0 && (f & FLAG.bag) !== 0,
  ];

  function seedWith(test, from) {
    for (let s = from; s < from + 40000; s++) if (test(fieldOf(s, FIELD.flags), fieldOf(s, FIELD.hem))) return s;
    return from;
  }

  const sites = [
    { zone: 'street', y: null, cx: 10.2, cz: 10.2, r: 1.7, rx: 13.0, rz: 9.6, dx: 0.95, dz: 0, face: Math.PI / 4, seed: 1000 },
    { zone: 'concourse', y: LEVEL.conc.floor, cx: -2.6, cz: 29.0, r: 1.6, rx: 0.4, rz: 28.4, dx: 0.95, dz: 0, face: 0.17, seed: 2000 },
    { zone: 'line1', y: LEVEL.l1.plat, cx: -2.6, cz: 29.7, r: 1.5, rx: 0.4, rz: 29.3, dx: 0.95, dz: 0, face: 0.17, seed: 3000 },
    { zone: 'line2', y: LEVEL.l2.plat, cx: 29.7, cz: -2.6, r: 1.5, rx: 29.3, rz: 0.4, dx: 0, dz: 0.95, face: 1.4, seed: 4000 },
  ];
  for (const s of sites) s.row = wants.map((w, i) => seedWith(w, s.seed + i * 977));

  const escA = ctx.escalators.A_down;
  const escL2 = ctx.escalators.L2_down;
  const spot = { x: 0, y: 0, z: 0, ang: 0, visible: true, turn: 0, h: 0 };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function run(t, put) {
    const tt = mod(t, T);
    const turn = (TAU * 35 * tt) / T;
    const gait = (TAU * 258 * tt) / T;
    for (const s of sites) {
      for (let k = 0; k < 7; k++) {
        const a = turn + (k / 7) * TAU;
        const x = s.cx + s.r * Math.sin(a);
        const z = s.cz + s.r * Math.cos(a);
        put(x, s.y === null ? walkY(x, z) : s.y, z, a + HALF, gait + k * 1.7, 1, s.seed + 500 + k, s.zone);
      }
      for (let i = 0; i < ROW_POSE.length; i++) {
        const x = s.rx + s.dx * i;
        const z = s.rz + s.dz * i;
        put(x, s.y === null ? walkY(x, z) : s.y, z, s.face, gait + i, ROW_POSE[i], s.row[i], s.zone);
      }
    }
    const A = BANKS.A;
    const stairGait = (TAU * 119 * tt) / T;
    for (let k = 0; k < 6; k++) {
      const u = mod(0.6 * tt + k * 3.55, A.run);
      const down = k % 2 === 0;
      const x = down ? A.topA + u : A.botA - u;
      const y = bankY(A, x);
      put(x, y, down ? 28.81 : 27.94, down ? HALF : -HALF, stairGait + k * 2.1, 1, 5000 + k, 'street', 'concourse', clamp01((A.topY - y) / (A.topY - A.botY)));
    }
    if (escA) {
      const h = Math.atan2(escA.heading[0], escA.heading[1]);
      for (let k = 0; k < 4; k++) {
        escA.world(0.2 + mod(escA.v * tt + k * 3.2, escA.Lv - 0.4), spot);
        put(spot.x, spot.y, spot.z, h, 0, 0, 5100 + k, 'street', 'concourse', clamp01((A.topY - spot.y) / (A.topY - A.botY)));
      }
    }
    if (escL2) {
      const B = BANKS.L2;
      const h = Math.atan2(escL2.heading[0], escL2.heading[1]);
      for (let k = 0; k < 6; k++) {
        escL2.world(0.2 + mod(escL2.v * tt + k * 4.4, escL2.Lv - 0.4), spot);
        put(spot.x, spot.y, spot.z, h, 0, 0, 5200 + k, 'concourse', 'line2', clamp01((B.topY - spot.y) / (B.topY - B.botY)));
      }
    }
    const cuts = [31.45, 31.8, 32.0, 32.2, 32.38];
    for (let k = 0; k < cuts.length; k++) put(11 + k * 0.9, LEVEL.conc.floor, cuts[k], k % 2 === 0 ? HALF : 0.3, gait, k === 4 ? 1 : 0, 5300 + k, 'concourse');
    put(29 + mod(2 * tt, 6), LEVEL.l1.plat, 25.85, HALF, 0, 0, 5400, 'line1');
  }

  return { max: 96, run };
}
