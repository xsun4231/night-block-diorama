import { Color } from 'three';
import { TRAIN } from '../config.js';
import { capPoly, crownOutline, deck, halfOutline, plate, profile, quadN, ring, tone, wallX } from './trainsShape.js';

export const HALF = TRAIN.width / 2;
export const SKIN = 0.07;
export const INNER = HALF - SKIN;
export const FLOOR = TRAIN.floor;
export const SILL = TRAIN.sill;
export const ROOF = TRAIN.roof;
export const BAND0 = FLOOR + 0.4;
export const BAND1 = FLOOR + 0.62;
export const GLAZE0 = FLOOR + 0.85;
export const GLAZE1 = FLOOR + 1.85;
export const HEAD = FLOOR + TRAIN.doorHeight;
export const CEIL = FLOOR + 2.25;
export const DOOR_HALF = TRAIN.doorWidth / 2;
export const CAR_HALF = TRAIN.carLength / 2;
export const SALOON = 4.3;
export const PASS = 0.7;
export const PASS_TOP = FLOOR + 2.05;
export const BULK = TRAIN.carCenters[TRAIN.cars - 1] + SALOON;
export const NOSE_LEN = TRAIN.length / 2 - BULK;
export const CHIN = FLOOR + 0.15;
export const BROW = HEAD + 0.12;
export const STAND = TRAIN.standHalfWidth;
export const LEAF = DOOR_HALF;
export const PLUG = 0.085;
export const PILLAR = 0.2;
export const RAIL_Y = FLOOR + 1.92;
export const RAIL_Z = 1.02;

const OUT = [
  [0, SILL], [HALF - 0.16, SILL], [HALF - 0.04, SILL + 0.07], [HALF, FLOOR], [HALF, BAND0], [HALF, BAND1], [HALF, GLAZE0], [HALF, GLAZE1], [HALF, HEAD],
  [HALF - 0.015, HEAD + 0.12], [HALF - 0.07, HEAD + 0.26], [HALF - 0.18, HEAD + 0.39], [HALF - 0.35, HEAD + 0.485], [HALF - 0.58, HEAD + 0.55], [HALF - 0.9, HEAD + 0.59], [0, ROOF],
];

const INN = [
  [0, FLOOR], [INNER, FLOOR], [INNER, GLAZE0], [INNER, GLAZE1], [INNER, HEAD], [INNER, HEAD + 0.07], [INNER - 0.08, CEIL - 0.04], [INNER - 0.25, CEIL], [PASS, CEIL], [0.5, CEIL], [0, CEIL],
];

const OUTP = profile(OUT);
const INNP = profile(INN, true);
const OUT_LAST = OUT.length - 2;
const INN_LAST = INN.length - 2;

export function widthAt(y) {
  for (let i = 1; i < OUT.length - 1; i++) {
    const a = OUT[i];
    const c = OUT[i + 1];
    if (y <= c[1]) {
      const t = Math.max(0, Math.min(1, (y - a[1]) / (c[1] - a[1])));
      return a[0] + (c[0] - a[0]) * t;
    }
  }
  return 0;
}

export function roofAt(z) {
  const a = Math.abs(z);
  for (let i = OUT.length - 1; i > 8; i--) {
    const p = OUT[i];
    const q = OUT[i - 1];
    if (a <= q[0]) {
      const t = (a - p[0]) / (q[0] - p[0]);
      return p[1] + (q[1] - p[1]) * t;
    }
  }
  return HEAD;
}

function rake(y) {
  if (y < CHIN) {
    const k = (CHIN - y) / 0.3;
    return 0.1 * k * k;
  }
  if (y <= GLAZE0) return 0;
  if (y <= BROW) return (0.47 * (y - GLAZE0)) / (BROW - GLAZE0);
  return 0.47 + 0.45 * Math.pow((y - BROW) / (ROOF - BROW), 1.6);
}

function bulge(a) {
  return a <= 0.8 ? 0 : 0.36 * Math.pow((a - 0.8) / (HALF - 0.8), 2.2);
}

export function faceAt(z, y) {
  return NOSE_LEN - rake(y) - bulge(Math.abs(z));
}

export function livery(line, palette) {
  const base = new Color(line.color);
  const grey = new Color(0x2c3036);
  const fluoro = palette.kelvin(6500, 1);
  return {
    line: base,
    door: base.clone().multiplyScalar(0.86),
    body: new Color(0xc6ccd2),
    sole: new Color(0x2b2e33),
    under: new Color(0x26292d),
    band: new Color(0x0b0d10),
    screen: new Color(0x05070a),
    roofEdge: new Color(0xa9afb6),
    roof: new Color(0x8b9198),
    gasket: new Color(0x121416),
    tread: new Color(0xb39a3c),
    bumper: new Color(0x23262a),
    rubber: new Color(0x17181a),
    gear: new Color(0x3b3f45),
    gearLight: new Color(0x5a5f66),
    wheel: new Color(0x73787f),
    floor: new Color(0x6b717a),
    floorDoor: new Color(0x93968c),
    wall: new Color(0xdfe5ea),
    cove: new Color(0xe9edf0),
    ceil: new Color(0xf2f4f5),
    vent: new Color(0xbfc5cb),
    doorIn: new Color(0xb7c0c9),
    seat: base.clone().lerp(grey, 0.18),
    seatBack: base.clone().lerp(grey, 0.4),
    plinth: new Color(0x9aa1a8),
    steel: new Color(0xc9cfd4),
    strap: new Color(0x8d939a),
    handle: new Color(0xe6e8ea),
    card: new Color(0xeef1f3),
    cabDoor: new Color(0xb4bcc3),
    passage: new Color(0x9ea5ac),
    passageFloor: new Color(0x6c7178),
    warn: new Color(0xd9b21f),
    strip: fluoro.clone().multiplyScalar(4.5),
    head: fluoro.clone().multiplyScalar(16),
    marker: fluoro.clone().multiplyScalar(7),
    tail: palette.TONE.signalRed.clone().multiplyScalar(5),
    headOff: new Color(0x3b4046),
    tailOff: new Color(0x3a0c09),
  };
}

function skinTone(pal, y) {
  if (y < FLOOR) return pal.sole;
  if (y < BAND0) return pal.body;
  if (y < BAND1) return pal.line;
  if (y < GLAZE0) return pal.body;
  if (y < GLAZE1) return pal.band;
  if (y < HEAD + 0.13) return pal.body;
  if (y < HEAD + 0.4) return pal.roofEdge;
  return pal.roof;
}

function outerTone(pal, prof) {
  return (k) => (k === 0 ? pal.under : skinTone(pal, (prof.pts[k][1] + prof.pts[k + 1][1]) / 2));
}

function innerTone(pal, floor) {
  return (k) => {
    if (k === 0) return floor;
    if (k <= 3) return pal.wall;
    if (k <= 6) return pal.cove;
    if (k === INN_LAST) return pal.vent;
    return pal.ceil;
  };
}

function openings(car) {
  const [a, b] = car.doors;
  return [
    { a: car.ox + a - DOOR_HALF, b: car.ox + a + DOOR_HALF, kind: 'door', at: car.ox + a },
    { a: car.ox + a + DOOR_HALF + PILLAR, b: car.ox + b - DOOR_HALF - PILLAR, kind: 'window' },
    { a: car.ox + b - DOOR_HALF, b: car.ox + b + DOOR_HALF, kind: 'door', at: car.ox + b },
  ];
}

function reveal(b, pal, o, y0, y1, sillTone) {
  for (const s of [1, -1]) {
    wallX(b, o.a, 1, y0, y1, s * INNER, s * HALF, pal.gasket);
    wallX(b, o.b, -1, y0, y1, s * INNER, s * HALF, pal.gasket);
    deck(b, y0, 1, o.a, o.b, s * INNER, s * HALF, sillTone);
    deck(b, y1, -1, o.a, o.b, s * INNER, s * HALF, pal.gasket);
  }
}

function leaf(target, pal, x0, x1, s, meet) {
  const zo = s * (HALF - 0.015);
  const zi = s * (INNER + 0.015);
  const zg = s * (HALF - SKIN / 2);
  const y0 = FLOOR + 0.004;
  const y1 = HEAD - 0.004;
  const kick = FLOOR + 0.16;
  const gx0 = x0 + 0.11;
  const gx1 = x1 - 0.11;
  plate(target.shell, x0, x1, y0, kick, zo, s, pal.sole);
  plate(target.inner, x0, x1, y0, kick, zi, -s, pal.plinth);
  for (const [a, c, d, e] of [[x0, x1, kick, GLAZE0], [x0, x1, GLAZE1, y1], [x0, gx0, GLAZE0, GLAZE1], [gx1, x1, GLAZE0, GLAZE1]]) {
    plate(target.shell, a, c, d, e, zo, s, pal.door);
    plate(target.inner, a, c, d, e, zi, -s, pal.doorIn);
  }
  wallX(target.inner, x0, -1, y0, y1, zi, zo, meet === x0 ? pal.gasket : pal.plinth);
  wallX(target.inner, x1, 1, y0, y1, zi, zo, meet === x1 ? pal.gasket : pal.plinth);
  deck(target.inner, y1, 1, x0, x1, zi, zo, pal.gasket);
  deck(target.inner, y0, -1, x0, x1, zi, zo, pal.gasket);
  wallX(target.inner, gx0, 1, GLAZE0, GLAZE1, zi, zo, pal.gasket);
  wallX(target.inner, gx1, -1, GLAZE0, GLAZE1, zi, zo, pal.gasket);
  deck(target.inner, GLAZE0, 1, gx0, gx1, zi, zo, pal.gasket);
  deck(target.inner, GLAZE1, -1, gx0, gx1, zi, zo, pal.gasket);
  target.glass.quad([gx0, GLAZE0, zg], [gx1, GLAZE0, zg], [gx1, GLAZE1, zg], [gx0, GLAZE1, zg]);
}

function signQuad(b, c, r, u, w, h) {
  const p = (a, d) => [c[0] + r[0] * a + u[0] * d, c[1] + r[1] * a + u[1] * d, c[2] + r[2] * a + u[2] * d];
  const n = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
  b.quad(p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2), { normal: n });
}

function carShell(kit, car) {
  const { shell, inner, glass, pal } = kit;
  const xa = car.ox - (car.cabMinus ? SALOON : CAR_HALF);
  const xb = car.ox + (car.cabPlus ? SALOON : CAR_HALF);
  const sa = car.ox - SALOON;
  const sb = car.ox + SALOON;
  const skin = outerTone(pal, OUTP);
  const lining = innerTone(pal, pal.floor);
  const liningDoor = innerTone(pal, pal.floorDoor);
  const plain = (k) => (skin(k) === pal.band ? pal.body : skin(k));
  let x = xa;
  let xi = sa;
  if (!car.cabMinus) {
    ring(shell, OUTP, 0, OUT_LAST, xa, sa, plain);
    x = sa;
  }
  for (const o of openings(car)) {
    ring(shell, OUTP, 0, OUT_LAST, x, o.a, skin);
    ring(inner, INNP, 0, INN_LAST, xi, o.a, lining);
    if (o.kind === 'door') {
      ring(shell, OUTP, 0, 2, o.a, o.b, skin);
      ring(shell, OUTP, 8, OUT_LAST, o.a, o.b, skin);
      ring(inner, INNP, 0, 0, o.a, o.b, liningDoor);
      ring(inner, INNP, 4, INN_LAST, o.a, o.b, lining);
      reveal(shell, pal, o, FLOOR, HEAD, pal.tread);
      for (const s of [1, -1]) {
        const moving = s === kit.side;
        leaf(moving ? kit.leafA : kit, pal, o.at - DOOR_HALF, o.at, s, o.at);
        leaf(moving ? kit.leafB : kit, pal, o.at, o.at + DOOR_HALF, s, o.at);
        deck(inner, FLOOR + 0.004, 1, o.a, o.b, s * (INNER - 0.1), s * INNER, pal.warn);
        shell.box(o.at, HEAD + 0.055, s * (HALF + 0.016), 2 * (DOOR_HALF + LEAF), 0.09, 0.032, { color: pal.roofEdge });
        shell.box(o.at, HEAD + 0.055, s * (HALF + 0.036), 0.36, 0.064, 0.012, { color: pal.gasket });
        if (moving) kit.doorLamp.box(o.at, HEAD + 0.055, s * (HALF + 0.044), 0.27, 0.036, 0.006);
      }
    } else {
      ring(shell, OUTP, 0, 5, o.a, o.b, skin);
      ring(shell, OUTP, 7, OUT_LAST, o.a, o.b, skin);
      ring(inner, INNP, 0, 1, o.a, o.b, lining);
      ring(inner, INNP, 3, INN_LAST, o.a, o.b, lining);
      reveal(shell, pal, o, GLAZE0, GLAZE1, pal.gasket);
      const mid = (o.a + o.b) / 2;
      for (const s of [1, -1]) {
        const zg = s * (HALF - SKIN / 2);
        glass.quad([o.a, GLAZE0, zg], [o.b, GLAZE0, zg], [o.b, GLAZE1, zg], [o.a, GLAZE1, zg]);
        for (const m of [-1.5, 0, 1.5]) shell.box(mid + m, (GLAZE0 + GLAZE1) / 2, zg, 0.07, GLAZE1 - GLAZE0 + 0.02, SKIN - 0.012, { color: pal.band });
        signQuad(kit.sign, [mid, (GLAZE1 + HEAD) / 2 - 0.003, s * (HALF + 0.005)], [s, 0, 0], [0, 1, 0], 1.0, 0.125);
      }
    }
    x = o.b;
    xi = o.b;
  }
  ring(shell, OUTP, 0, OUT_LAST, x, car.cabPlus ? xb : sb, skin);
  if (!car.cabPlus) ring(shell, OUTP, 0, OUT_LAST, sb, xb, plain);
  ring(inner, INNP, 0, INN_LAST, xi, sb, lining);
}

function carEnds(kit, car) {
  const { shell, inner, pal } = kit;
  for (const e of [-1, 1]) {
    const cab = e > 0 ? car.cabPlus : car.cabMinus;
    const xs = car.ox + e * SALOON;
    if (cab) {
      capPoly(inner, halfOutline(INN, 0), xs, -e, pal.wall);
      wallX(inner, xs - e * 0.004, -e, FLOOR, FLOOR + 1.96, -0.37, 0.37, pal.cabDoor);
      wallX(inner, xs - e * 0.008, -e, FLOOR + 1.15, FLOOR + 1.75, -0.22, 0.22, 0x1b2228);
      continue;
    }
    const xe = car.ox + e * CAR_HALF;
    capPoly(inner, halfOutline(INN, PASS), xs, -e, pal.wall);
    capPoly(inner, crownOutline(INN, PASS, PASS_TOP), xs, -e, pal.wall);
    for (const s of [1, -1]) {
      plate(inner, xs, xe, FLOOR, PASS_TOP, s * PASS, -s, pal.passage);
      wallX(inner, xs - e * 0.004, -e, FLOOR + 1.12, FLOOR + 1.78, s * 0.8, s * 1.24, pal.card);
      wallX(inner, xs - e * 0.008, -e, FLOOR + 1.38, FLOOR + 1.47, s * 0.84, s * 1.2, pal.line);
      wallX(inner, xs - e * 0.008, -e, FLOOR + 1.56, FLOOR + 1.6, s * 0.84, s * 1.08, pal.strap);
    }
    deck(inner, FLOOR, 1, xs, xe, -PASS, PASS, pal.passageFloor);
    deck(inner, PASS_TOP, -1, xs, xe, -PASS, PASS, pal.cove);
    capPoly(shell, halfOutline(OUT, PASS), xe, e, pal.sole);
    capPoly(shell, crownOutline(OUT, PASS, PASS_TOP), xe, e, pal.sole);
    wallX(shell, xe, e, SILL, FLOOR, -PASS, PASS, pal.sole);
  }
}

function saloon(kit, car) {
  const { inner, glass, lamp, pal } = kit;
  const ox = car.ox;
  const [dA, dB] = car.doors;
  const bay = [dA + DOOR_HALF + LEAF + 0.06, dB - DOOR_HALF - LEAF - 0.06];
  const perches = [bay, [-SALOON + 0.04, dA - DOOR_HALF - 0.03], [dB + DOOR_HALF + 0.03, SALOON - 0.04]];
  for (const s of [1, -1]) {
    for (const [a, c] of perches) {
      inner.boxMinMax([ox + a, FLOOR, s * (INNER - 0.2)], [ox + c, FLOOR + 0.56, s * INNER], { color: pal.plinth });
      inner.boxMinMax([ox + a, FLOOR + 0.56, s * (STAND + 0.03)], [ox + c, FLOOR + 0.68, s * (INNER - 0.01)], { color: pal.seat });
      inner.boxMinMax([ox + a, FLOOR + 0.68, s * (INNER - 0.07)], [ox + c, FLOOR + 0.83, s * INNER], { color: pal.seatBack });
    }
    for (const x of bay) {
      const at = ox + x + (x < 0 ? -0.025 : 0.025);
      glass.quad([at, FLOOR + 0.2, s * (STAND + 0.03)], [at, FLOOR + 0.2, s * INNER], [at, FLOOR + 1.72, s * INNER], [at, FLOOR + 1.72, s * (STAND + 0.03)]);
      inner.cyl(at, FLOOR + 0.9, s * (STAND + 0.03), 0.016, 1.8, { seg: 6, color: pal.steel });
      inner.box(at, FLOOR + 1.74, s * ((STAND + 0.03 + INNER) / 2), 0.03, 0.03, INNER - STAND - 0.03, { color: pal.steel });
    }
    for (const d of car.doors) {
      for (const k of [-1, 1]) {
        inner.cyl(ox + d + k * (DOOR_HALF + 0.05), (FLOOR + CEIL) / 2, s * 1.0, 0.02, CEIL - FLOOR, { seg: 6, color: pal.warn });
      }
    }
    inner.cyl(ox, RAIL_Y, s * RAIL_Z, 0.018, 2 * SALOON - 0.1, { axis: 'x', seg: 6, color: pal.steel });
    for (let x = -4.2; x <= 4.21; x += 1.4) {
      inner.cyl(ox + x, (RAIL_Y + CEIL) / 2, s * RAIL_Z, 0.012, CEIL - RAIL_Y, { seg: 5, color: pal.steel });
    }
    for (let x = -4.0; x <= 4.01; x += 0.4) {
      inner.box(ox + x, RAIL_Y - 0.085, s * RAIL_Z, 0.016, 0.15, 0.03, { color: pal.strap });
      inner.box(ox + x, RAIL_Y - 0.195, s * RAIL_Z, 0.035, 0.075, 0.1, { color: pal.handle });
    }
    deck(lamp, CEIL - 0.006, -1, ox - SALOON + 0.05, ox + SALOON - 0.05, s * 0.5, s * PASS, pal.strip);
  }
}

function bellows(kit, xa, xb) {
  const { dark, inner, pal } = kit;
  const P = [[0, 1.0], [0.86, 1.0], [0.96, 1.1], [0.96, 3.22], [0.86, 3.34], [0, 3.34]];
  const folds = 6;
  const mid = 2.17;
  const puff = (p, g) => [p[0] * (1 + g / 0.96), mid + (p[1] - mid) * (1 + g / 1.17)];
  for (let i = 0; i < folds; i++) {
    const x0 = xa + ((xb - xa) * i) / folds;
    const x1 = xa + ((xb - xa) * (i + 1)) / folds;
    const g0 = i % 2 ? 0.045 : 0;
    const g1 = (i + 1) % 2 ? 0.045 : 0;
    for (const s of [1, -1]) {
      for (let k = 0; k < P.length - 1; k++) {
        const a0 = puff(P[k], g0);
        const c0 = puff(P[k + 1], g0);
        const a1 = puff(P[k], g1);
        const c1 = puff(P[k + 1], g1);
        const dz = P[k + 1][0] - P[k][0];
        const dy = P[k + 1][1] - P[k][1];
        dark.quad([x0, a0[1], s * a0[0]], [x1, a1[1], s * a1[0]], [x1, c1[1], s * c1[0]], [x0, c0[1], s * c0[0]], { color: i % 2 ? pal.rubber : pal.gear, normal: [0, -dz, s * dy] });
      }
    }
  }
  const w = PASS + 0.02;
  for (const s of [1, -1]) plate(inner, xa, xb, FLOOR, PASS_TOP, s * w, -s, pal.passageFloor);
  deck(inner, FLOOR, 1, xa, xb, -w, w, pal.passageFloor);
  deck(inner, PASS_TOP, -1, xa, xb, -w, w, pal.passageFloor);
}

function noseRows() {
  const rows = [SILL, SILL + 0.07, FLOOR, CHIN, BAND0, BAND1, GLAZE0, GLAZE0 + 0.25, GLAZE0 + 0.5, GLAZE0 + 0.75, GLAZE1, HEAD];
  for (let i = 9; i < OUT.length; i++) rows.push(OUT[i][1]);
  return rows;
}

function faceTone(pal, z, y) {
  const a = Math.abs(z);
  if (y < CHIN) return pal.bumper;
  if (y < BAND0) return pal.body;
  if (y < BAND1) return pal.line;
  if (y < GLAZE0) return pal.body;
  if (y < BROW) {
    const k = widthAt(y) / HALF;
    if (a < 1.1 * k) return y < GLAZE1 ? pal.screen : pal.band;
    if (a < 1.2 * k) return pal.band;
    return pal.body;
  }
  if (y < HEAD + 0.4) return pal.roofEdge;
  return pal.roof;
}

function nose(kit, dir) {
  const { shell, dark, lamp, pal } = kit;
  const rows = noseRows();
  const half = [0, 0.3, 0.6, 0.8, 0.9, 1.0, 1.1, 1.2, 1.28, 1.35, 1.4].map((v) => v / HALF);
  const cols = [...half.slice(1).reverse().map((v) => -v), ...half];
  const X = (u) => dir * (BULK + u);
  const point = (j, i) => {
    const y = rows[j];
    const z = cols[i] * widthAt(y);
    return [X(faceAt(z, y)), y, z];
  };
  const normal = (j, i) => {
    const y = rows[j];
    const z = cols[i] * widthAt(y);
    const e = 0.004;
    const fy = (faceAt(z, Math.min(ROOF, y + e)) - faceAt(z, Math.max(SILL, y - e))) / (Math.min(ROOF, y + e) - Math.max(SILL, y - e));
    const fz = (faceAt(z + e, y) - faceAt(z - e, y)) / (2 * e);
    const len = Math.hypot(1, fy, fz);
    return [dir / len, -fy / len, -fz / len];
  };
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols.length - 1; i++) {
      const yc = (rows[j] + rows[j + 1]) / 2;
      const zc = ((cols[i] + cols[i + 1]) / 2) * widthAt(yc);
      quadN(shell, point(j, i), point(j, i + 1), point(j + 1, i + 1), point(j + 1, i), normal(j, i), normal(j, i + 1), normal(j + 1, i + 1), normal(j + 1, i), faceTone(pal, zc, yc));
    }
  }
  const side = profile([[0, SILL], ...rows.map((y) => [widthAt(y), y])]);
  ring(shell, side, 1, side.count - 1, dir * BULK, (z, y) => X(faceAt(z, y)), (k) => skinTone(pal, (side.pts[k][1] + side.pts[k + 1][1]) / 2));
  const w0 = widthAt(SILL);
  for (let i = 0; i < cols.length - 1; i++) {
    const z0 = cols[i] * w0;
    const z1 = cols[i + 1] * w0;
    shell.quad([dir * BULK, SILL, z0], [X(faceAt(z0, SILL)), SILL, z0], [X(faceAt(z1, SILL)), SILL, z1], [dir * BULK, SILL, z1], { color: pal.under, normal: [0, -1, 0] });
  }
  const lampY = FLOOR + 0.275;
  for (const s of [1, -1]) {
    for (const [z, r, lit, off, on] of [[1.0, 0.07, dir > 0, pal.headOff, pal.head], [0.8, 0.052, dir < 0, pal.tailOff, pal.tail]]) {
      const u = faceAt(z, lampY);
      dark.cyl(X(u), lampY, s * z, r + 0.024, 0.07, { axis: 'x', seg: 14, color: pal.gasket });
      shell.cyl(X(u + 0.002), lampY, s * z, r, 0.074, { axis: 'x', seg: 14, color: off });
      if (lit) lamp.cyl(X(u + 0.042), lampY, s * z, r - 0.004, 0.006, { axis: 'x', seg: 14, color: on });
    }
  }
  const my = HEAD + 0.2;
  const mu = faceAt(0, my);
  dark.box(X(mu), my, 0, 0.07, 0.07, 0.3, { color: pal.gasket });
  if (dir > 0) lamp.box(X(mu + 0.037), my, 0, 0.006, 0.04, 0.22, { color: pal.marker });
  signQuad(kit.sign, [X(faceAt(0, (GLAZE1 + BROW) / 2) + 0.012), (GLAZE1 + BROW) / 2, 0], [0, 0, -dir], [-dir * 0.347, 0.938, 0], 1.5, 0.19);
  dark.box(X(0.78), 0.64, 0, 0.84, 0.24, 0.24, { color: pal.gear });
  dark.box(X(1.1), 0.64, 0, 0.2, 0.34, 0.42, { color: pal.gearLight });
  dark.box(X(0.96), 0.4, 0, 0.2, 0.24, 2.3, { color: pal.bumper });
  for (const s of [1, -1]) {
    dark.box(X(0.86), 0.4, s * 1.2, 0.36, 0.24, 0.1, { color: pal.bumper, ry: -dir * s * 0.5 });
    dark.box(X(1.02), 0.31, s * 0.75, 0.06, 0.18, 0.14, { color: pal.gearLight });
  }
}

export function buildBody(kit) {
  const cars = TRAIN.carCenters.map((ox, i) => ({
    ox,
    cabMinus: i === 0,
    cabPlus: i === TRAIN.cars - 1,
    doors: [TRAIN.doorOffsets[2 * i] - ox, TRAIN.doorOffsets[2 * i + 1] - ox],
  }));
  for (const car of cars) {
    carShell(kit, car);
    carEnds(kit, car);
    saloon(kit, car);
  }
  for (let i = 0; i < cars.length - 1; i++) bellows(kit, cars[i].ox + CAR_HALF, cars[i + 1].ox - CAR_HALF);
  nose(kit, 1);
  nose(kit, -1);
  return cars;
}

export function bakeInterior(geometry, tint, gain) {
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  const col = geometry.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, Math.min(1, (pos.getY(i) - FLOOR) / (CEIL - FLOOR)));
    const ny = nrm.getY(i);
    let f;
    if (ny > 0.6) f = 0.72 + 0.14 * h;
    else if (ny < -0.6) f = h > 0.8 ? 1.0 : 0.42;
    else f = 0.68 + 0.24 * h + 0.06 * Math.abs(nrm.getZ(i)) - 0.06 * Math.abs(nrm.getX(i));
    if (ny <= 0.6 && h < 0.07) f *= 0.72 + (0.28 * h) / 0.07;
    f *= gain;
    col.setXYZ(i, col.getX(i) * f * tint.r, col.getY(i) * f * tint.g, col.getZ(i) * f * tint.b);
  }
  col.needsUpdate = true;
  return geometry;
}

export function toneOf(c) {
  return tone(c);
}
