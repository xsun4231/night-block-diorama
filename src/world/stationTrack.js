import { BLOCK, TRACK, TRAIN } from '../config.js';

const O = BLOCK.over;

const COL = {
  sleeper: 0x8b8d8b,
  rust: 0x4a3628,
  railHead: 0xc4cad0,
  clip: 0x2b2e31,
  dark: 0x25282b,
  third: 0x9aa0a6,
  cover: 0xc7b35c,
  galv: 0x8f979d,
  cableA: 0x17181a,
  cableB: 0x2b3440,
  cableC: 0x6b3a1e,
  pipeBlue: 0x51616e,
  pipeRed: 0x8c2f27,
  concrete: 0x77797a,
  white: 0xd9dde0,
  yellow: 0xd6a51c,
  black: 0x17181a,
  steel: 0xaab1b8,
  cabinet: 0x65736f,
  cabinetDoor: 0x55625e,
  trolley: 0xcf9712,
  red: 0xa5281f,
  timber: 0x5b4632,
  crate: 0x7a2a22,
};

export const RIB_PITCH = 4.7;
export const SIDING = 29.9;

export function buildLine(ctx, kit, L, cfg) {
  const { palette } = ctx;
  const { end, far, ceil } = cfg;
  const axis = L.axis;
  const rail = L.rail;
  const plat = L.plat;
  const c = L.track;
  const edge = L.platEdge;
  const zone = L.zone;
  const pitch = TRACK.sleeperPitch;
  const railY = rail + TRACK.railTop;
  const half = TRACK.gauge / 2 + 0.036;
  const lampGlow = palette.kelvin(6500, 3.2);
  const redGlow = palette.TONE.signalRed.clone().multiplyScalar(3);
  const greenGlow = palette.TONE.signalGreen.clone().multiplyScalar(2);
  const lamps = [];

  function rails(m, s, a0, a1, centre) {
    for (const sgn of [-1, 1]) {
      const lr = centre + sgn * half;
      m.box(a0, rail + 0.055, lr - 0.07, a1, rail + 0.072, lr + 0.07, COL.rust);
      m.box(a0, rail + 0.072, lr - 0.011, a1, rail + 0.146, lr + 0.011, COL.rust);
      s.box(a0, rail + 0.146, lr - 0.036, a1, railY, lr + 0.036, COL.railHead);
    }
  }

  function sleepers(m, a0, a1, centre, clips) {
    const k0 = Math.ceil((a0 + 0.14) / pitch);
    const k1 = Math.floor((a1 - 0.14) / pitch);
    for (let k = k0; k <= k1; k++) {
      const a = k * pitch;
      m.box(a - 0.13, rail, centre - 1.2, a + 0.13, rail + 0.055, centre - 0.3, COL.sleeper);
      m.box(a - 0.13, rail, centre + 0.3, a + 0.13, rail + 0.055, centre + 1.2, COL.sleeper);
      if (!clips) continue;
      for (const sgn of [-1, 1]) {
        const lr = centre + sgn * half;
        m.box(a - 0.06, rail + 0.055, lr - 0.135, a + 0.06, rail + 0.09, lr - 0.075, COL.clip);
        m.box(a - 0.06, rail + 0.055, lr + 0.075, a + 0.06, rail + 0.09, lr + 0.135, COL.clip);
      }
    }
  }

  function every(a0, a1, step, fn) {
    for (let a = Math.ceil(a0 / step) * step; a < a1; a += step) fn(a);
  }

  function run(a0, a1, set) {
    const m = kit.pen(`${set}.matte`, axis);
    const s = kit.pen(`${set}.steel`, axis);
    sleepers(m, a0, a1, c, true);
    rails(m, s, a0, a1, c);
    every(a0 + 0.1, a1 - 0.1, 2.6, (a) => m.box(a - 0.04, rail, far + 0.1, a + 0.04, rail + 0.33, far + 0.24, COL.dark));
    s.box(a0, rail + 0.33, far + 0.13, a1, rail + 0.41, far + 0.21, COL.third);
    m.box(a0, rail + 0.46, far + 0.07, a1, rail + 0.48, far + 0.27, COL.cover);
    m.box(a0, rail + 0.3, far + 0.05, a1, rail + 0.48, far + 0.07, COL.cover);
    for (const ty of [rail + 3.08, rail + 3.42]) {
      s.box(a0, ty, far + 0.05, a1, ty + 0.012, far + 0.27, COL.galv);
      s.box(a0, ty, far + 0.258, a1, ty + 0.06, far + 0.27, COL.galv);
      m.cylA(a0, a1, ty + 0.04, far + 0.095, 0.028, COL.cableA, 6);
      m.cylA(a0, a1, ty + 0.034, far + 0.155, 0.022, COL.cableB, 6);
      m.cylA(a0, a1, ty + 0.042, far + 0.21, 0.03, COL.cableA, 6);
    }
    every(a0 + 0.1, a1 - 0.1, 1.95, (a) => {
      m.box(a - 0.02, rail + 3.02, far, a + 0.02, rail + 3.08, far + 0.27, COL.dark);
      m.box(a - 0.02, rail + 3.36, far, a + 0.02, rail + 3.42, far + 0.27, COL.dark);
    });
    m.cylA(a0, a1, ceil - 0.2, far + 0.62, 0.075, COL.pipeBlue, 8);
    m.cylA(a0, a1, ceil - 0.15, far + 0.98, 0.045, COL.pipeRed, 8);
    s.box(a0, ceil - 0.21, c + 0.5, a1, ceil - 0.198, c + 0.84, COL.galv);
    m.cylA(a0, a1, ceil - 0.17, c + 0.6, 0.028, COL.cableA, 6);
    m.cylA(a0, a1, ceil - 0.174, c + 0.69, 0.024, COL.cableC, 6);
    m.cylA(a0, a1, ceil - 0.17, c + 0.76, 0.028, COL.cableB, 6);
    every(a0 + 0.1, a1 - 0.1, 3.9, (a) => {
      m.box(a - 0.02, ceil - 0.31, far + 0.5, a + 0.02, ceil - 0.285, far + 1.08, COL.dark);
      m.box(a - 0.012, ceil - 0.285, far + 0.5, a + 0.012, ceil, far + 0.524, COL.dark);
      m.box(a - 0.012, ceil - 0.285, far + 1.056, a + 0.012, ceil, far + 1.08, COL.dark);
      m.box(a - 0.012, ceil - 0.21, c + 0.48, a + 0.012, ceil, c + 0.5, COL.dark);
      m.box(a - 0.012, ceil - 0.21, c + 0.84, a + 0.012, ceil, c + 0.86, COL.dark);
    });
  }

  function signal(a, set) {
    const m = kit.pen(`${set}.matte`, axis);
    m.box(a, rail + 2.2, far + 0.03, a + 0.2, rail + 2.86, far + 0.27, COL.black);
    m.box(a - 0.13, rail + 2.75, far + 0.05, a, rail + 2.77, far + 0.25, COL.black);
    m.box(a - 0.13, rail + 2.47, far + 0.05, a, rail + 2.49, far + 0.25, COL.black);
    lamps.push({ a: a - 0.005, y: rail + 2.65, l: far + 0.15, tone: 'red' });
    lamps.push({ a: a - 0.005, y: rail + 2.37, l: far + 0.15, tone: 'green' });
    return a;
  }

  function platform() {
    const m = kit.pen(`${zone}.matte`, axis);
    m.box(end, plat - 0.13, edge, O, plat, edge + 0.1, COL.white);
    m.box(end, plat, edge + 0.1, O, plat + 0.004, edge + 0.19, COL.white);
    for (let a = end + 0.6; a < O; a += 0.4) m.box(a + 0.004, plat, edge + 0.5, a + 0.396, plat + 0.007, edge + 0.9, COL.yellow);
    for (let i = 0; i < TRAIN.doorOffsets.length; i++) {
      const d = L.stop + TRAIN.doorOffsets[i];
      m.box(d - 0.7, plat, edge + 0.23, d + 0.7, plat + 0.005, edge + 0.45, L.color);
      for (const sgn of [-1, 1]) {
        m.box(d + sgn * 0.74 - 0.035, plat, edge + 0.95, d + sgn * 0.74 + 0.035, plat + 0.004, edge + 2.05, COL.white);
        m.box(d + sgn * 0.74, plat, edge + 1.98, d + sgn * 1.1, plat + 0.004, edge + 2.05, COL.white);
      }
      m.box(d - 0.09, plat, edge + 1.0, d + 0.09, plat + 0.004, edge + 1.4, L.color);
      m.tri([d - 0.3, plat + 0.004, edge + 1.4], [d + 0.3, plat + 0.004, edge + 1.4], [d, plat + 0.004, edge + 1.85], L.color, [0, 1, 0]);
    }
  }

  function platformEnd() {
    const t = kit.pen(`${zone}.tile`, axis);
    const s = kit.pen(`${zone}.steel`, axis);
    const m = kit.pen(`${zone}.matte`, axis);
    const g0 = edge + 0.17;
    const g1 = edge + 1.32;
    t.box(end, plat, g1, end + 0.14, plat + 2.3, 31.99, 0xffffff);
    s.box(end - 0.012, plat + 2.3, g1 - 0.012, end + 0.152, plat + 2.335, 31.99, COL.steel);
    s.box(end + 0.03, plat, g0, end + 0.11, plat + 2.1, g0 + 0.07, COL.steel);
    s.box(end + 0.035, plat + 0.1, g0 + 0.07, end + 0.105, plat + 0.16, g1, COL.steel);
    s.box(end + 0.035, plat + 1.94, g0 + 0.07, end + 0.105, plat + 2.0, g1, COL.steel);
    for (let i = 1; i <= 9; i++) {
      const l = g0 + 0.07 + ((g1 - g0 - 0.07) * i) / 10;
      s.box(end + 0.058, plat + 0.16, l - 0.011, end + 0.082, plat + 1.94, l + 0.011, COL.steel);
    }
    m.box(end + 0.04, plat + 0.95, g0 + 0.2, end + 0.1, plat + 1.3, g1 - 0.13, COL.yellow);
    for (let j = 0; j < 4; j++) m.box(end + 0.036, plat + 0.95, g0 + 0.26 + j * 0.2, end + 0.104, plat + 1.3, g0 + 0.34 + j * 0.2, COL.black);
  }

  function wagon(m, s, tc, cab) {
    const deck = railY + 0.66;
    for (const da of [-1.25, 1.25]) {
      for (const sgn of [-1, 1]) s.cylL(SIDING + sgn * half - 0.05, SIDING + sgn * half + 0.05, tc + da, railY + 0.3, 0.3, COL.third, 14);
      m.cylL(SIDING - 0.7, SIDING + 0.7, tc + da, railY + 0.3, 0.06, COL.dark, 6);
    }
    m.box(tc - 2.1, railY + 0.42, SIDING - 0.95, tc + 2.1, railY + 0.62, SIDING + 0.95, COL.trolley);
    m.box(tc - 2.05, railY + 0.62, SIDING - 0.9, tc + 2.05, deck, SIDING + 0.9, COL.dark);
    for (const e of [-1, 1]) {
      for (let j = 0; j < 6; j++) m.box(tc + e * 2.1, railY + 0.42, SIDING - 0.95 + j * 0.3167, tc + e * 2.115, railY + 0.62, SIDING - 0.95 + (j + 1) * 0.3167, j % 2 ? COL.black : COL.yellow);
      for (const sgn of [-1, 1]) m.cylA(tc + e * 2.115 - 0.02, tc + e * 2.115 + 0.2, railY + 0.52, SIDING + sgn * 0.6, 0.07, COL.dark, 8);
    }
    if (cab) {
      m.box(tc + 0.7, deck, SIDING - 0.85, tc + 1.95, deck + 1.3, SIDING + 0.85, COL.trolley);
      m.box(tc + 0.69, deck + 0.6, SIDING - 0.86, tc + 1.96, deck + 1.05, SIDING + 0.86, COL.black);
      m.box(tc + 0.62, deck + 1.3, SIDING - 0.9, tc + 2.0, deck + 1.35, SIDING + 0.9, COL.dark);
      m.cylL(SIDING - 0.34, SIDING - 0.29, tc - 1.2, deck + 0.55, 0.55, COL.timber, 16);
      m.cylL(SIDING + 0.29, SIDING + 0.34, tc - 1.2, deck + 0.55, 0.55, COL.timber, 16);
      m.cylL(SIDING - 0.29, SIDING + 0.29, tc - 1.2, deck + 0.55, 0.4, COL.cableA, 16);
      m.box(tc - 0.4, deck, SIDING - 0.8, tc + 0.4, deck + 0.34, SIDING - 0.3, COL.crate);
      m.cylY(tc - 0.15, SIDING + 0.62, deck, deck + 1.0, 0.11, COL.pipeBlue, 8);
      m.cylY(tc + 0.15, SIDING + 0.62, deck, deck + 1.0, 0.11, COL.pipeBlue, 8);
    } else {
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 4; i++) m.box(tc - 1.3, deck + 0.02 + j * 0.24, SIDING - 0.74 + i * 0.38, tc + 1.1, deck + 0.22 + j * 0.24, SIDING - 0.74 + i * 0.38 + 0.28, COL.sleeper);
        m.box(tc - 0.9, deck + j * 0.24, SIDING - 0.8, tc - 0.8, deck + 0.02 + j * 0.24, SIDING + 0.8, COL.timber);
        m.box(tc + 0.6, deck + j * 0.24, SIDING - 0.8, tc + 0.7, deck + 0.02 + j * 0.24, SIDING + 0.8, COL.timber);
      }
      m.box(tc + 1.35, deck, SIDING - 0.7, tc + 1.95, deck + 0.5, SIDING + 0.1, COL.crate);
    }
  }

  function bay() {
    const set = `${zone}t`;
    const m = kit.pen(`${set}.matte`, axis);
    const s = kit.pen(`${set}.steel`, axis);
    const g = kit.pen('glow', axis);
    for (let k = 0; k < 4; k++) {
      const a1 = end - 0.1 - k * RIB_PITCH;
      const a0 = a1 - 0.45;
      m.box(a0, ceil - 0.42, far, a1, ceil, O, COL.concrete);
      m.box(a0, rail, far, a1, ceil - 0.42, far + 0.26, COL.concrete);
      if (k > 0) {
        m.box(a0, rail, edge + 0.1, a1, ceil - 0.42, edge + 0.5, COL.concrete);
        for (let j = 0; j < 5; j++) m.box(a0 - 0.004, rail + 0.2 + j * 0.2, edge + 0.096, a1 + 0.004, rail + 0.4 + j * 0.2, edge + 0.504, j % 2 ? COL.black : COL.yellow);
        g.box(a0 + 0.1, rail + 2.6, edge + 0.5, a1 - 0.1, rail + 2.7, edge + 0.55, lampGlow);
      }
      const na = a1 + 0.225 - RIB_PITCH / 2;
      if (na < end - 1) g.box(na - 0.14, rail + 2.32, far + 0.02, na + 0.14, rail + 2.4, far + 0.09, lampGlow);
    }
    const sEnd = end - 3.7;
    sleepers(m, -O, sEnd, SIDING, false);
    rails(m, s, -O, sEnd, SIDING);
    const bx = sEnd + 0.1;
    for (const sgn of [-1, 1]) {
      const lr = SIDING + sgn * half;
      m.box(bx, railY, lr - 0.06, bx + 0.12, rail + 1.0, lr + 0.06, COL.red);
      m.profile([[bx - 0.95, railY], [bx, railY], [bx, rail + 0.9], [bx - 0.1, rail + 0.9]], lr - 0.04, lr + 0.04, COL.red);
    }
    for (let j = 0; j < 6; j++) m.box(bx - 0.07, rail + 0.72, SIDING - 0.96 + j * 0.32, bx + 0.03, rail + 0.98, SIDING - 0.96 + (j + 1) * 0.32, j % 2 ? COL.white : COL.red);
    g.box(bx - 0.08, rail + 1.0, SIDING - 0.05, bx, rail + 1.08, SIDING + 0.05, redGlow);
    wagon(m, s, end - 8.9, cfg.cab);
    m.box(end - 0.8, rail, 29.1, end - 0.02, rail + 0.08, 31.7, COL.concrete);
    for (const l0 of [29.15, 30.0, 30.85]) {
      m.box(end - 0.74, rail + 0.08, l0, end - 0.06, rail + 1.95, l0 + 0.8, COL.cabinet);
      m.box(end - 0.752, rail + 0.16, l0 + 0.04, end - 0.74, rail + 1.88, l0 + 0.76, COL.cabinetDoor);
      s.box(end - 0.77, rail + 0.95, l0 + 0.66, end - 0.752, rail + 1.1, l0 + 0.69, COL.steel);
      g.box(end - 0.758, rail + 1.72, l0 + 0.1, end - 0.752, rail + 1.75, l0 + 0.13, greenGlow);
    }
    const rs = (plat - rail) / 6;
    for (let k = 1; k <= 5; k++) s.box(end - k * 0.27, plat - k * rs - 0.035, edge + 0.22, end - (k - 1) * 0.27, plat - k * rs, edge + 1.18, COL.galv);
    for (const l of [edge + 0.19, edge + 1.18]) m.profile([[end, plat - 0.02], [end, plat - 0.3], [end - 1.35, rail], [end - 1.62, rail]], l, l + 0.03, COL.dark);
    s.cylY(end - 1.6, edge + 1.2, rail, rail + 0.98, 0.02, COL.steel, 6);
    s.cylY(end - 0.03, edge + 1.2, plat, plat + 0.98, 0.02, COL.steel, 6);
    s.cylI(end - 1.6, rail + 0.97, end - 0.03, plat + 0.97, edge + 1.2, 0.02, COL.steel, 6);
    const pa = end - 12.6;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 2; i++) m.box(pa - 1.2, rail + 0.04 + j * 0.24, 31.22 + i * 0.36, pa + 1.2, rail + 0.24 + j * 0.24, 31.5 + i * 0.36, COL.sleeper);
      m.box(pa - 0.8, rail + j * 0.24, 31.2, pa - 0.7, rail + 0.04 + j * 0.24, 31.9, COL.timber);
      m.box(pa + 0.7, rail + j * 0.24, 31.2, pa + 0.8, rail + 0.04 + j * 0.24, 31.9, COL.timber);
    }
    for (let i = 0; i < 4; i++) {
      m.box(end - 9.6, rail + 0.02, 31.3 + i * 0.16, end - 4.4, rail + 0.14, 31.37 + i * 0.16, COL.rust);
      if (i < 3) m.box(end - 9.3, rail + 0.16, 31.38 + i * 0.16, end - 4.7, rail + 0.28, 31.45 + i * 0.16, COL.rust);
    }
    m.box(end - 8.6, rail, 31.25, end - 8.5, rail + 0.02, 31.9, COL.timber);
    m.box(end - 5.6, rail, 31.25, end - 5.5, rail + 0.02, 31.9, COL.timber);
  }

  run(-O, end, `${zone}t`);
  run(end, O, zone);
  platform();
  platformEnd();
  bay();
  const arrival = signal(end - 0.75, `${zone}t`);
  const starter = signal(30.6, zone);
  return { lamps, arrival, starter };
}
