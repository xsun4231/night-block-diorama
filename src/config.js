export const SEED = 20261208;

export const DEG = Math.PI / 180;
export const SLOPE = 30 * DEG;
export const TAN_S = Math.tan(SLOPE);
export const SIN_S = Math.sin(SLOPE);
export const COS_S = Math.cos(SLOPE);

export const BLOCK = { half: 32, over: 34, top: 0, bottom: -26.5, capTop: 3, maxHeight: 24 };

export const STREET = {
  roadHalf: 7,
  laneCenters: [1.7, 4.9],
  laneWidth: 3.2,
  curb: 0.16,
  sidewalkOuter: 11.5,
  curbReturn: 5,
  crosswalkCenter: 10,
  crosswalkWidth: 3,
  stopLine: 12.6,
  turnRadius: 6.5,
  pathHalf: 60,
  lotLine: 12,
  furnitureLine: 7.8,
  furnitureStrip: [7.25, 8.3],
  walkZone: [8.5, 11.5],
  signalPole: [7.7, 12.3],
  lamp: { y: 8.5, arm: 2.0, intensity: 1000, cutoff: 15, angle: 1.2, penumbra: 0.6 },
  mastLight: { y: 9.0, reach: 3.8, intensity: 1000, cutoff: 32, angle: 1.2, penumbra: 0.6 },
};

export const LEVEL = {
  street: STREET.curb,
  conc: { floor: -6.0, ceil: -1.8 },
  l1: { plat: -12.4, ceil: -6.5, rail: -13.5, tunnelCeil: -8.6 },
  l2: { plat: -20.5, ceil: -6.5, lowCeil: -14.9, rail: -21.6, tunnelCeil: -17.0 },
};

export const ZONES = ['street', 'concourse', 'line1', 'line2'];

export const APPROACHES = [
  { id: 'E', road: 'ew', heading: [1, 0], axis: 'x', lanes: [1.7, 4.9], right: 'S', conflict: 'zp' },
  { id: 'W', road: 'ew', heading: [-1, 0], axis: 'x', lanes: [-1.7, -4.9], right: 'N', conflict: 'zn' },
  { id: 'S', road: 'ns', heading: [0, 1], axis: 'z', lanes: [-1.7, -4.9], right: 'W', conflict: 'xn' },
  { id: 'N', road: 'ns', heading: [0, -1], axis: 'z', lanes: [1.7, 4.9], right: 'E', conflict: 'xp' },
];

export const CROSSWALKS = [
  { id: 'zp', along: 'x', at: 10, span: [-7.42, 7.42], walk: 'walkEW', road: 'ew' },
  { id: 'zn', along: 'x', at: -10, span: [-7.42, 7.42], walk: 'walkEW', road: 'ew' },
  { id: 'xp', along: 'z', at: 10, span: [-7.42, 7.42], walk: 'walkNS', road: 'ns' },
  { id: 'xn', along: 'z', at: -10, span: [-7.42, 7.42], walk: 'walkNS', road: 'ns' },
];

export const PARK = { lot: 'fr', center: [18, 18], pathWidth: 2.4, plazaRadius: 3.2, paths: [[[12, 18], [24, 18]], [[18, 12], [18, 24]]], lowHeight: 3, sightBase: 0.55, sightSlope: 0.8, featureRadius: 0.8, tallTrees: [[23.0, 20.5], [20.5, 23.0]] };

export const SIGNAL_POLES = [
  { id: 'mE', kind: 'mast', approach: 'E', x: -12.3, z: 7.7, arm: [0, -1], face: [-1, 0], ped: { crosswalk: 'xn', face: [0, -1] } },
  { id: 'mW', kind: 'mast', approach: 'W', x: 12.3, z: -7.7, arm: [0, 1], face: [1, 0], ped: { crosswalk: 'xp', face: [0, 1] } },
  { id: 'mS', kind: 'mast', approach: 'S', x: -7.7, z: -12.3, arm: [1, 0], face: [0, -1], ped: { crosswalk: 'zn', face: [1, 0] } },
  { id: 'mN', kind: 'mast', approach: 'N', x: 7.7, z: 12.3, arm: [-1, 0], face: [0, 1], ped: { crosswalk: 'zp', face: [-1, 0] } },
  { id: 'pFL', kind: 'post', x: -7.7, z: 12.3, ped: { crosswalk: 'zp', face: [1, 0] } },
  { id: 'pBR', kind: 'post', x: 7.7, z: -12.3, ped: { crosswalk: 'zn', face: [-1, 0] } },
  { id: 'pFR', kind: 'post', x: 12.3, z: 7.7, ped: { crosswalk: 'xp', face: [0, -1] } },
  { id: 'pBL', kind: 'post', x: -12.3, z: -7.7, ped: { crosswalk: 'xn', face: [0, 1] } },
];

export const STREET_LAMPS = [
  { x: 17, z: 7.8, arm: [0, -1] },
  { x: 27, z: -7.8, arm: [0, 1] },
  { x: -17, z: -7.8, arm: [0, 1] },
  { x: -27, z: 7.8, arm: [0, -1] },
  { x: -7.8, z: 17, arm: [1, 0] },
  { x: 7.8, z: 27, arm: [-1, 0] },
  { x: 7.8, z: -17, arm: [-1, 0] },
  { x: -7.8, z: -27, arm: [1, 0] },
];

export const STREET_TREES = [
  { x: -22, z: 7.8 },
  { x: -27, z: -7.8 },
  { x: -7.8, z: -22 },
  { x: 7.8, z: -22 },
  { x: 17.5, z: -7.8 },
  { x: -7.8, z: 25 },
];

export const WALK = {
  limit: 31.4,
  sidewalk: [8.5, 11.5],
  plaza: [24.4, 27.1],
  plazaBand: [24.0, 24.4],
  concourse: [26.6, 31.4],
  nearGate: [26.1, 31.4],
  gateReach: 2.5,
  concourseBand: [25.5, 26.4],
  platformStrip: [27.9, 31.4],
  wellClear: 29.0,
  l1Extent: [-17.4, 16.4],
  l2Extent: [-16.4, 31.4],
  underEscalator: 19,
};

export const LIGHT_BUDGET = {
  street: { 'world/street': 8, 'sim/signals': 4, 'world/buildings': 10, 'world/park': 4, 'world/fitout': 4 },
  concourse: { 'world/station': 20, 'world/fitout': 4 },
  line1: { 'world/station': 13, 'sim/trains': 4, 'world/fitout': 3 },
  line2: { 'world/station': 17, 'sim/trains': 4, 'world/fitout': 3 },
};

export const LOTS = {
  fl: { id: 'fl', kind: 'shops', x: [-31, -12], z: [12, 24] },
  br: { id: 'br', kind: 'shops', x: [12, 24], z: [-31, -12] },
  bl: { id: 'bl', kind: 'landmark', x: [-31, -12], z: [-31, -12] },
  fr: { id: 'fr', kind: 'park', x: [12, 24], z: [12, 24] },
};

function door(id, lot, x, z, nx, nz) {
  const tx = -nz;
  const tz = nx;
  return {
    id, lot, x, z, nx, nz,
    width: 1.6,
    height: 2.3,
    out: [x + nx * 0.7, z + nz * 0.7],
    inside: [x - nx * 1.5, z - nz * 1.5],
    hide: [x - nx * 1.5 + tx * 2.5, z - nz * 1.5 + tz * 2.5],
  };
}

export const DOORS = [
  door('D1', 'fl', -24, 24, 0, 1),
  door('D2', 'fl', -15, 24, 0, 1),
  door('D3', 'fl', -12, 17, 1, 0),
  door('D4', 'fl', -21, 12, 0, -1),
  door('D5', 'br', 24, -22, 1, 0),
  door('D6', 'br', 24, -16.5, 1, 0),
  door('D7', 'br', 12, -20, -1, 0),
  door('D8', 'br', 18, -12, 0, 1),
  door('D9', 'bl', -12, -20, 1, 0),
  door('D10', 'bl', -21, -12, 0, 1),
  door('D11', 'bl', -27, -12, 0, 1),
];

function bank(id, axis, topA, topY, botY, sign, down, up, zone, extra = {}) {
  const rise = topY - botY;
  const run = rise / TAN_S;
  return { id, axis, topA, topY, botA: topA + sign * run, botY, sign, down, up, zone, rise, run, ...extra };
}

export const BANKS = {
  A: bank('A', 'x', -28.0, STREET.curb, -6.0, 1, 31.2, 29.95, 'concourse', { stairs: [27.5, 29.25], open: true }),
  B: bank('B', 'z', -28.0, STREET.curb, -6.0, 1, 29.95, 31.2, 'concourse', { stairs: [27.5, 29.25], open: true }),
  L1: bank('L1', 'x', 28.0, -6.0, -12.4, -1, 29.95, 31.2, 'line1'),
  L2: bank('L2', 'z', 2.0, -6.0, -20.5, 1, 29.95, 31.2, 'line2'),
};

export const ESC = {
  stepWidth: 0.8,
  unitWidth: 1.2,
  pitch: 0.4,
  speed: 0.65,
  flat: 1.2,
  plate: 0.8,
  kneeTop: 1.5,
  kneeBottom: 1.0,
  truss: 1.0,
  handrail: 1.05,
  sprocket: 0.32,
  tail: 0.3,
  tread: 0.012,
  headroom: 2.6,
};

export const ESCALATORS = Object.values(BANKS).flatMap((b) => ['down', 'up'].map((dir) => ({
  id: `${b.id}_${dir}`,
  bank: b.id,
  dir,
  axis: b.axis,
  lane: b[dir],
  zone: b.zone,
  sign: b.sign,
  topA: b.topA,
  topY: b.topY,
  botA: b.botA,
  botY: b.botY,
  rise: b.rise,
  run: b.run,
  open: !!b.open,
})));

export const GATES = {
  A: { id: 'A', axis: 'x', at: -8.5, lanes: [26.4, 27.25, 28.1, 28.95, 29.8, 30.65], inbound: [5, 4, 3], outbound: [0, 1, 2], y: -6.0, length: 1.8, passage: 0.55, span: [25.5, 32] },
  B: { id: 'B', axis: 'z', at: -8.5, lanes: [26.4, 27.25, 28.1, 28.95, 29.8, 30.65], inbound: [0, 1, 2], outbound: [5, 4, 3], y: -6.0, length: 1.8, passage: 0.55, span: [25.5, 32] },
};

export const TRAIN = {
  cars: 3,
  carLength: 11,
  gap: 0.6,
  length: 34.2,
  width: 2.8,
  height: 2.75,
  doorWidth: 1.4,
  doorHeight: 2.0,
  doorOffsets: [-14.5, -8.7, -2.9, 2.9, 8.7, 14.5],
  platformGap: 0.15,
  floor: 1.1,
  sill: 0.95,
  roof: 3.7,
  carCenters: [-11.6, 0, 11.6],
  standHalfWidth: 0.95,
  standHalfLength: 4.2,
};

export const TRACK = { gauge: 1.435, railTop: 0.18, sleeperPitch: 0.65, wheelRadius: 0.38, envelopeHalf: 1.5, envelopeTop: 3.9, wallReach: 0.3 };

export const VESTIBULE = { depth: 2.4, left: 1.0, right: 2.9, height: 2.6, portal: 1.0, portalHalf: 0.8, walkLine: 1.5, hideAt: 2.5 };

export const LINES = {
  l1: { id: 'l1', name: '1', zone: 'line1', axis: 'x', dir: 1, track: 25.85, platEdge: 27.4, rail: -13.5, plat: -12.4, stop: -1.0, hall: [-18, 34], headway: 72, offset: 20, dwell: 26, color: 0xe2552d },
  l2: { id: 'l2', name: '2', zone: 'line2', axis: 'z', dir: 1, track: 25.85, platEdge: 27.4, rail: -21.6, plat: -20.5, stop: 2.0, hall: [-17, 34], headway: 96, offset: 50, dwell: 28, color: 0x1fae8f },
};

export const KINEMATICS = { brake: 0.9, accel: 0.8, jerkTime: 1.4, vMax: 16, lead: 24, doorDelay: 1.5, doorTime: 1.3, doorCloseBefore: 3.0 };

export const SIGNAL = { cycle: 48, green: 18, yellow: 3.5, allRed: 2.5, walk: 7, flash: 11 };

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function lcm(...v) {
  return v.reduce((a, b) => (a * b) / gcd(a, b));
}

export const T = lcm(SIGNAL.cycle, LINES.l1.headway, LINES.l2.headway);

export const IDM = {
  car: { v0: 12.0, T: 1.2, a: 1.6, b: 2.2, s0: 2.0, delta: 4, len: 4.4, wid: 1.8, height: 1.45 },
  taxi: { v0: 12.5, T: 1.1, a: 1.9, b: 2.4, s0: 2.0, delta: 4, len: 4.6, wid: 1.8, height: 1.5 },
  bus: { v0: 9.5, T: 1.6, a: 1.0, b: 1.8, s0: 2.5, delta: 4, len: 10.5, wid: 2.5, height: 3.1 },
};

export const TRAFFIC = { perLanePerCycle: 5, rightTurnShare: 0.2, taxiShare: 0.22, busPerApproachPerLoop: 3 };

export const PEOPLE = { speed: 1.3, speedJitter: 0.15, radius: 0.25, height: 1.7, perTrain: 16, max: 420, transfersPerLoop: 12, stayersPerTrain: 8, walkersPerLoop: 120, parkTrips: 36, plazaTrips: 24, stairShare: 0.2, stairSpeed: 0.6 };

export const KELVIN = { sodium: 2000, shop: 2350, tungsten: 2800, neutral: 4200, fluoro: 6500, balance: 4900 };

export const CAMERA = {
  fov: 28,
  near: 3,
  far: 900,
  azimuth: 45,
  elevation: 30,
  target: [0, -9, 0],
  minPolar: 0.25,
  maxPolar: 1.45,
  damping: 0.07,
  idle: 4,
  easeIn: 3.5,
  revolutionsPerLoop: 2,
};

export const QUALITY = { msaa: 4, maxPixelRatio: 2, bloomLevels: 6, dofTaps: 28 };

const O = BLOCK.over;
const LIP = 0.35;
const LIP_RUN = LIP / TAN_S;

function slopeFloor(axis, a0, y0, sign) {
  const d = COS_S * y0 + sign * SIN_S * a0;
  return axis === 'x' ? [-sign * SIN_S, -COS_S, 0, d] : [0, -COS_S, -sign * SIN_S, d];
}

export const VOIDS = [
  { id: 'concF', zone: 'concourse', min: [-18.6, -6.0, 25.5], max: [O, -1.8, O] },
  { id: 'concR', zone: 'concourse', min: [25.5, -6.0, -18.6], max: [O, -1.8, O] },
  { id: 'stairA', zone: 'concourse', open: true, min: [BANKS.A.topA - LIP_RUN, -6.0, 27.4], max: [-17.3, BLOCK.capTop, O], planes: [slopeFloor('x', BANKS.A.topA, BANKS.A.topY - LIP, 1)] },
  { id: 'stairB', zone: 'concourse', open: true, min: [27.4, -6.0, BANKS.B.topA - LIP_RUN], max: [O, BLOCK.capTop, -17.3], planes: [slopeFloor('z', BANKS.B.topA, BANKS.B.topY - LIP, 1)] },
  { id: 'l1plat', zone: 'line1', min: [-18.0, -12.4, 27.4], max: [O, -6.5, O] },
  { id: 'l1track', zone: 'line1', min: [-O, -13.5, 24.0], max: [O, -8.6, 27.5] },
  { id: 'l1tunnel', zone: 'line1', min: [-O, -13.5, 27.4], max: [-17.9, -8.6, O] },
  { id: 'l1well', zone: 'line1', min: [23.15, -6.6, 29.3], max: [28.45, -5.9, O] },
  { id: 'l2hall', zone: 'line2', min: [27.4, -20.5, -17.0], max: [O, -6.5, 23.4] },
  { id: 'l2low', zone: 'line2', min: [27.4, -20.5, 23.3], max: [O, -14.9, O] },
  { id: 'l2track', zone: 'line2', min: [24.0, -21.6, -O], max: [27.5, -17.0, O] },
  { id: 'l2tunnel', zone: 'line2', min: [27.4, -21.6, -O], max: [O, -17.0, -16.9] },
  { id: 'l2well', zone: 'line2', min: [29.3, -6.6, 1.55], max: [O, -5.9, 6.9] },
];

const R = STREET.roadHalf;
const C = STREET.curb;
const KERB_RAMP = 0.9;

export const SOLIDS = [
  { id: 'earth', min: [-O, BLOCK.bottom - 2, -O], max: [O, 0, O] },
  { id: 'slabFR', min: [R, 0, R], max: [O, C, O] },
  { id: 'slabFL', min: [-O, 0, R], max: [-R, C, O] },
  { id: 'slabBR', min: [R, 0, -O], max: [O, C, -R] },
  { id: 'slabBL', min: [-O, 0, -O], max: [-R, C, -R] },
];

export function groundY(x, z) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax <= R || az <= R) return 0;
  const c = R + STREET.curbReturn;
  if (ax < c && az < c) {
    const dx = c - ax;
    const dz = c - az;
    if (dx * dx + dz * dz > STREET.curbReturn * STREET.curbReturn) return 0;
  }
  return C;
}

export function walkY(x, z) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const r = STREET.curbReturn;
  const c = R + r;
  if (ax < R || az < R || ax > c || az > c) return groundY(x, z);
  const s = Math.max(0, Math.min(1, (r - Math.hypot(c - ax, c - az)) / KERB_RAMP));
  return C * s * s * (3 - 2 * s);
}

export function kerbAt(lat) {
  const r = STREET.curbReturn;
  const c = R + r - Math.abs(lat);
  return c <= 0 ? R : R + r - Math.sqrt(Math.max(0, r * r - c * c));
}

export function lampHead(lamp) {
  const a = STREET.lamp.arm;
  return [lamp.x + lamp.arm[0] * a, STREET.lamp.y, lamp.z + lamp.arm[1] * a];
}

export function mastHead(pole) {
  const k = STREET.mastLight.reach / Math.hypot(pole.x, pole.z);
  return [pole.x - pole.x * k, STREET.mastLight.y, pole.z - pole.z * k];
}

export function bankY(b, a) {
  const d = (a - b.topA) * b.sign;
  if (d <= 0) return b.topY;
  if (d >= b.run) return b.botY;
  return b.topY - d * TAN_S;
}

export function escalatorPoint(e, a, y, out = [0, 0, 0]) {
  if (e.axis === 'x') {
    out[0] = a;
    out[1] = y;
    out[2] = e.lane;
  } else {
    out[0] = e.lane;
    out[1] = y;
    out[2] = a;
  }
  return out;
}
