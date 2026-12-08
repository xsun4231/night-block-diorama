import { Color, CylinderGeometry, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3 } from 'three';
import { STREET, STREET_LAMPS } from '../config.js';

const C = STREET.curb;
const STRIP_LAT = 7.775;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const Y = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _s = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();
const _r = new Matrix4();
const tubeCache = new Map();

const TINT = {
  mast: 0x2b302d,
  housing: 0x6d7273,
  iron: 0x2a2c2e,
  steel: 0xa9aeb2,
  wood: 0x7a5636,
  bin: 0x26332b,
  brass: 0x9a8346,
  hydrant: 0x9a2a1c,
  cap: 0xb9b6a8,
  cabinet: 0x56605a,
  concrete: 0x7e807c,
  soil: 0x1d1711,
  leaf: 0x46522a,
  leafLight: 0x5f6a2e,
  red: 0x8a2018,
  yellow: 0xb8901e,
  cream: 0xa39f8f,
  glass: 0x121416,
  rubber: 0x141414,
};

const STRIP = {
  WS: { axis: 'x', dir: -1, side: 1 },
  WN: { axis: 'x', dir: -1, side: -1 },
  ES: { axis: 'x', dir: 1, side: 1 },
  EN: { axis: 'x', dir: 1, side: -1 },
  NW: { axis: 'z', dir: -1, side: -1 },
  NE: { axis: 'z', dir: -1, side: 1 },
  SW: { axis: 'z', dir: 1, side: -1 },
  SE: { axis: 'z', dir: 1, side: 1 },
};

const STRIP_ITEMS = [
  ['WS', 15.3, 'bin'], ['WS', 16.9, 'bench'], ['WS', 19.3, 'rack', 1], ['WS', 24.5, 'cabinet'], ['WS', 29.0, 'hydrant'], ['WS', 30.5, 'bin'],
  ['WN', 14.5, 'bin'], ['WN', 19.2, 'poster', 0], ['WN', 21.6, 'bench'], ['WN', 24.3, 'news'], ['WN', 29.8, 'rack', 0],
  ['ES', 14.5, 'bin'], ['ES', 19.6, 'bench'], ['ES', 21.8, 'hydrant'], ['ES', 25.0, 'bollard'], ['ES', 26.2, 'bollard'], ['ES', 27.4, 'bollard'], ['ES', 28.6, 'bollard'], ['ES', 30.4, 'cabinet'],
  ['EN', 15.4, 'hydrant'], ['EN', 20.0, 'bench'], ['EN', 21.6, 'bin'], ['EN', 23.4, 'news'], ['EN', 28.6, 'bollard'], ['EN', 29.8, 'bollard'], ['EN', 31.0, 'bollard'],
  ['NW', 15.3, 'bin'], ['NW', 17.6, 'rack', 1], ['NW', 20.0, 'cabinet'], ['NW', 24.5, 'bench'], ['NW', 29.2, 'hydrant'], ['NW', 30.6, 'postbox'],
  ['NE', 14.5, 'bin'], ['NE', 19.5, 'poster', 1], ['NE', 24.6, 'bench'], ['NE', 26.2, 'bin'], ['NE', 28.4, 'cabinet'],
  ['SW', 14.5, 'bin'], ['SW', 19.6, 'bench'], ['SW', 22.2, 'poster', 2], ['SW', 26.6, 'bollard'], ['SW', 27.8, 'bollard'], ['SW', 29.0, 'bollard'], ['SW', 30.2, 'bollard'],
  ['SE', 15.3, 'hydrant'], ['SE', 17.9, 'rack', 0], ['SE', 21.0, 'bench'], ['SE', 22.6, 'bin'], ['SE', 24.4, 'bollard'], ['SE', 25.6, 'bollard'], ['SE', 28.4, 'bollard'], ['SE', 29.6, 'bollard'], ['SE', 30.8, 'bollard'],
];

const BAND_ITEMS = [
  [-28.5, 24.2, 0, 1, 'planter'], [-26.5, 24.2, 0, 1, 'slim'], [-21.6, 24.2, 0, 1, 'planter'], [-19.5, 24.2, 0, 1, 'slim'], [-17.4, 24.2, 0, 1, 'planter'],
  [24.2, -29.5, 1, 0, 'planter'], [24.2, -27.3, 1, 0, 'slim'], [24.2, -25.0, 1, 0, 'planter'], [24.2, -19.25, 1, 0, 'planter'], [24.2, -13.6, 1, 0, 'slim'],
  [12.8, 24.2, 0, 1, 'glowpost'], [14.4, 24.2, 0, 1, 'glowpost'], [16.0, 24.2, 0, 1, 'glowpost'], [20.0, 24.2, 0, 1, 'glowpost'], [21.6, 24.2, 0, 1, 'glowpost'], [23.2, 24.2, 0, 1, 'glowpost'],
  [24.2, 12.8, 1, 0, 'glowpost'], [24.2, 14.4, 1, 0, 'glowpost'], [24.2, 16.0, 1, 0, 'glowpost'], [24.2, 20.0, 1, 0, 'glowpost'], [24.2, 21.6, 1, 0, 'glowpost'], [24.2, 23.2, 1, 0, 'glowpost'],
];

const BLOB = {
  lamp: [0.8, 0.8],
  bin: [0.85, 0.85],
  bench: [2.1, 0.95],
  rack: [3.2, 0.5],
  cabinet: [1.5, 0.85],
  hydrant: [0.65, 0.65],
  bollard: [0.42, 0.42],
  news: [1.9, 0.8],
  postbox: [0.85, 0.85],
  poster: [1.6, 0.6],
  planter: [1.7, 0.7],
  slim: [1.9, 0.7],
  glowpost: [0.36, 0.36],
};

function tubeGeometry(seg, taper) {
  const key = `${seg}|${taper}`;
  let g = tubeCache.get(key);
  if (!g) {
    g = new CylinderGeometry(taper, 1, 1, seg, 1).toNonIndexed();
    tubeCache.set(key, g);
  }
  return g;
}

function tube(b, p0, p1, r, color, seg = 8, r2 = r) {
  _a.set(p0[0], p0[1], p0[2]);
  _b.set(p1[0], p1[1], p1[2]);
  _d.subVectors(_b, _a);
  const len = _d.length();
  _q.setFromUnitVectors(Y, _d.divideScalar(len));
  _a.add(_b).multiplyScalar(0.5);
  _m.compose(_a, _q, _s.set(r, len, r));
  b.add(tubeGeometry(seg, r2 / r), _m, color);
}

function proto(geo, build) {
  const parts = { paint: new geo.Builder(), metal: new geo.Builder(), glow: new geo.Builder() };
  build(parts.paint, parts.metal, parts.glow);
  const out = {};
  for (const key of Object.keys(parts)) out[key] = parts[key].vertexCount > 0 ? parts[key].build() : null;
  return out;
}

function lampProto(geo, lens) {
  return proto(geo, (p, m, g) => {
    p.cyl(0, 0.02, 0, 0.21, 0.04, { color: TINT.mast, seg: 10 });
    p.cyl(0, 0.59, 0, 0.115, 1.1, { color: TINT.mast, seg: 10, r2: 0.1 });
    p.cyl(0, 1.16, 0, 0.125, 0.06, { color: TINT.mast, seg: 10 });
    p.cyl(0, 4.9, 0, 0.085, 7.42, { color: TINT.mast, seg: 10, r2: 0.055 });
    p.cyl(0, 8.68, 0, 0.06, 0.14, { color: TINT.mast, seg: 8, r2: 0.02 });
    p.box(0, 0.62, -0.112, 0.11, 0.32, 0.012, { color: TINT.iron });
    tube(p, [0, 8.3, 0], [1.6, 8.585, 0], 0.036, TINT.mast, 8);
    tube(p, [0, 7.92, 0], [0.82, 8.44, 0], 0.02, TINT.mast, 6);
    p.box(2.0, 8.59, 0, 0.92, 0.07, 0.2, { color: TINT.housing });
    p.box(1.6, 8.585, 0, 0.18, 0.1, 0.12, { color: TINT.housing });
    p.cyl(2.25, 8.65, 0, 0.03, 0.05, { color: TINT.iron, seg: 6 });
    g.box(2.0, 8.505, 0, 0.74, 0.09, 0.3, { color: lens });
  });
}

function binProto(geo) {
  return proto(geo, (p, m) => {
    p.cyl(0, 0.035, 0, 0.27, 0.07, { color: TINT.iron, seg: 12 });
    p.cyl(0, 0.46, 0, 0.245, 0.78, { color: TINT.bin, seg: 12 });
    m.cyl(0, 0.72, 0, 0.25, 0.035, { color: TINT.brass, seg: 12 });
    p.cyl(0, 0.92, 0, 0.265, 0.14, { color: TINT.bin, seg: 12, r2: 0.2 });
    p.cyl(0, 1.0, 0, 0.2, 0.02, { color: TINT.iron, seg: 12, r2: 0.12 });
    p.box(0, 0.9, 0.215, 0.26, 0.07, 0.06, { color: TINT.rubber });
    p.box(0, 0.9, -0.215, 0.26, 0.07, 0.06, { color: TINT.rubber });
  });
}

function benchProto(geo) {
  return proto(geo, (p, m) => {
    for (const x of [-0.72, 0.72]) {
      m.box(x, 0.21, 0.16, 0.05, 0.42, 0.05, { color: TINT.iron });
      m.box(x, 0.21, -0.2, 0.05, 0.42, 0.05, { color: TINT.iron });
      m.box(x, 0.4, -0.02, 0.05, 0.04, 0.44, { color: TINT.iron });
      m.box(x, 0.64, -0.245, 0.05, 0.5, 0.04, { color: TINT.iron, rx: -0.2 });
      m.box(x, 0.6, -0.02, 0.05, 0.03, 0.46, { color: TINT.iron });
      m.box(x, 0.5, 0.2, 0.05, 0.2, 0.03, { color: TINT.iron });
    }
    for (const z of [-0.16, -0.05, 0.06, 0.17]) p.box(0, 0.44, z, 1.7, 0.035, 0.09, { color: TINT.wood });
    for (const [y, z] of [[0.58, -0.235], [0.7, -0.26], [0.82, -0.285]]) p.box(0, y, z, 1.7, 0.09, 0.03, { color: TINT.wood, rx: -0.2 });
  });
}

function slimProto(geo) {
  return proto(geo, (p) => {
    p.box(-0.6, 0.2, 0, 0.14, 0.4, 0.34, { color: TINT.concrete });
    p.box(0.6, 0.2, 0, 0.14, 0.4, 0.34, { color: TINT.concrete });
    for (const z of [-0.13, -0.045, 0.04, 0.125]) p.box(0, 0.425, z, 1.6, 0.05, 0.07, { color: TINT.wood });
  });
}

function bollardProto(geo) {
  return proto(geo, (p, m) => {
    m.cyl(0, 0.015, 0, 0.11, 0.03, { color: TINT.iron, seg: 10 });
    p.cyl(0, 0.46, 0, 0.075, 0.86, { color: TINT.iron, seg: 10, r2: 0.065 });
    p.sphere(0, 0.89, 0, 0.068, { color: TINT.iron, seg: 10, sy: 0.05 });
    m.cyl(0, 0.72, 0, 0.073, 0.06, { color: TINT.cap, seg: 10 });
  });
}

function glowpostProto(geo, warm) {
  return proto(geo, (p, m, g) => {
    p.cyl(0, 0.3, 0, 0.08, 0.6, { color: TINT.iron, seg: 10 });
    g.cyl(0, 0.69, 0, 0.07, 0.18, { color: warm, seg: 10 });
    p.cyl(0, 0.805, 0, 0.09, 0.05, { color: TINT.iron, seg: 10 });
  });
}

function hydrantProto(geo) {
  return proto(geo, (p, m) => {
    p.cyl(0, 0.025, 0, 0.16, 0.05, { color: TINT.hydrant, seg: 10 });
    p.cyl(0, 0.3, 0, 0.1, 0.5, { color: TINT.hydrant, seg: 10 });
    p.cyl(0, 0.56, 0, 0.125, 0.03, { color: TINT.hydrant, seg: 10 });
    p.sphere(0, 0.575, 0, 0.105, { color: TINT.hydrant, seg: 10, sy: 0.09 });
    m.cyl(0, 0.68, 0, 0.03, 0.05, { color: TINT.cap, seg: 6 });
    p.cyl(0, 0.4, 0, 0.055, 0.36, { color: TINT.hydrant, seg: 8, axis: 'x' });
    m.cyl(0.19, 0.4, 0, 0.062, 0.03, { color: TINT.cap, seg: 8, axis: 'x' });
    m.cyl(-0.19, 0.4, 0, 0.062, 0.03, { color: TINT.cap, seg: 8, axis: 'x' });
    p.cyl(0, 0.36, 0.1, 0.07, 0.12, { color: TINT.hydrant, seg: 8, axis: 'z' });
    m.cyl(0, 0.36, 0.17, 0.078, 0.03, { color: TINT.cap, seg: 8, axis: 'z' });
  });
}

function cabinetProto(geo, led) {
  return proto(geo, (p, m, g) => {
    p.box(0, 0.05, 0, 1.16, 0.1, 0.46, { color: TINT.concrete });
    p.box(0, 0.675, 0, 1.1, 1.15, 0.4, { color: TINT.cabinet });
    p.box(0, 1.27, 0, 1.18, 0.04, 0.48, { color: TINT.cabinet });
    p.box(0, 0.675, 0.203, 0.012, 1.08, 0.006, { color: TINT.rubber });
    p.box(0, 0.675, -0.203, 0.012, 1.08, 0.006, { color: TINT.rubber });
    for (const x of [-0.28, 0.28]) {
      for (let i = 0; i < 5; i++) p.box(x, 1.0 + i * 0.035, 0.203, 0.36, 0.012, 0.008, { color: TINT.rubber });
    }
    m.box(-0.06, 0.7, 0.21, 0.025, 0.14, 0.025, { color: TINT.cap });
    m.box(0.06, 0.7, 0.21, 0.025, 0.14, 0.025, { color: TINT.cap });
    p.box(0.3, 0.55, 0.204, 0.16, 0.2, 0.004, { color: TINT.cream });
    g.box(-0.46, 1.16, 0.206, 0.035, 0.035, 0.012, { color: led });
  });
}

function rackProto(geo) {
  return proto(geo, (p, m) => {
    for (const cx of [-1.05, 0, 1.05]) {
      const pts = [[cx - 0.33, 0, 0], [cx - 0.33, 0.72, 0], [cx - 0.26, 0.8, 0], [cx + 0.26, 0.8, 0], [cx + 0.33, 0.72, 0], [cx + 0.33, 0, 0]];
      for (let i = 0; i < pts.length - 1; i++) tube(m, pts[i], pts[i + 1], 0.024, TINT.steel, 8);
      for (let i = 1; i < pts.length - 1; i++) m.sphere(pts[i][0], pts[i][1], 0, 0.024, { color: TINT.steel, seg: 8 });
      m.cyl(cx - 0.33, 0.006, 0, 0.055, 0.012, { color: TINT.steel, seg: 8 });
      m.cyl(cx + 0.33, 0.006, 0, 0.055, 0.012, { color: TINT.steel, seg: 8 });
    }
  });
}

function bikeProto(geo, tone) {
  return proto(geo, (p, m) => {
    const wheel = new TorusGeometry(0.31, 0.018, 5, 18);
    const rear = [-0.5, 0.33, 0];
    const front = [0.52, 0.33, 0];
    for (const hub of [rear, front]) {
      _r.makeTranslation(hub[0], hub[1], hub[2]);
      p.add(wheel, _r, TINT.rubber);
      m.cyl(hub[0], hub[1], 0, 0.03, 0.08, { color: TINT.cap, seg: 6, axis: 'z' });
    }
    const crank = [-0.08, 0.3, 0];
    const seat = [-0.2, 0.8, 0];
    tube(p, crank, seat, 0.016, tone, 6);
    tube(p, [-0.18, 0.74, 0], [0.36, 0.78, 0], 0.016, tone, 6);
    tube(p, crank, [0.39, 0.66, 0], 0.018, tone, 6);
    tube(p, crank, rear, 0.012, tone, 6);
    tube(p, [-0.185, 0.72, 0], rear, 0.011, tone, 6);
    tube(p, [0.34, 0.86, 0], front, 0.014, tone, 6);
    tube(m, [0.33, 0.9, -0.24], [0.33, 0.9, 0.24], 0.012, TINT.cap, 6);
    tube(m, [0.34, 0.86, 0], [0.33, 0.9, 0], 0.012, TINT.cap, 6);
    tube(m, seat, [-0.21, 0.84, 0], 0.012, TINT.cap, 6);
    p.box(-0.22, 0.855, 0, 0.24, 0.04, 0.1, { color: TINT.rubber });
  });
}

function newsProto(geo) {
  return proto(geo, (p, m) => {
    [TINT.yellow, TINT.red, TINT.cream].forEach((tone, i) => {
      const x = (i - 1) * 0.52;
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.14, 0.14]) m.box(x + lx, 0.08, lz, 0.03, 0.16, 0.03, { color: TINT.iron });
      }
      p.box(x, 0.6, 0, 0.46, 0.88, 0.38, { color: tone });
      p.box(x, 1.06, 0, 0.48, 0.04, 0.4, { color: tone });
      p.box(x, 0.74, 0.191, 0.36, 0.4, 0.006, { color: TINT.glass });
      p.box(x, 0.4, 0.191, 0.36, 0.14, 0.006, { color: TINT.cream });
      m.box(x + 0.16, 0.99, 0.195, 0.06, 0.06, 0.02, { color: TINT.cap });
    });
  });
}

function postboxProto(geo) {
  return proto(geo, (p) => {
    p.cyl(0, 0.06, 0, 0.25, 0.12, { color: TINT.rubber, seg: 14 });
    p.cyl(0, 0.72, 0, 0.22, 1.2, { color: TINT.red, seg: 14 });
    p.cyl(0, 1.35, 0, 0.245, 0.06, { color: TINT.red, seg: 14 });
    p.sphere(0, 1.38, 0, 0.235, { color: TINT.red, seg: 14, sy: 0.1 });
    p.box(0, 1.12, 0.213, 0.2, 0.035, 0.02, { color: TINT.rubber });
    p.box(0, 0.9, 0.218, 0.16, 0.12, 0.006, { color: TINT.cream });
  });
}

function planterProto(geo) {
  return proto(geo, (p) => {
    p.box(0, 0.24, 0, 1.4, 0.48, 0.38, { color: TINT.concrete });
    p.box(0, 0.47, 0, 1.3, 0.03, 0.28, { color: TINT.soil });
    const shrubs = [[-0.46, 0.62, 0.18, TINT.leaf], [-0.16, 0.66, 0.19, TINT.leafLight], [0.18, 0.63, 0.19, TINT.leaf], [0.47, 0.6, 0.17, TINT.leafLight], [0.02, 0.74, 0.13, TINT.leaf]];
    for (const [x, y, r, tone] of shrubs) p.sphere(x, y, 0, r, { color: tone, seg: 8, sy: r * 0.85 });
  });
}

function posterProto(geo) {
  return proto(geo, (p, m) => {
    p.box(0, 0.05, 0, 1.0, 0.1, 0.3, { color: TINT.concrete });
    m.box(-0.45, 0.25, 0, 0.08, 0.3, 0.1, { color: TINT.iron });
    m.box(0.45, 0.25, 0, 0.08, 0.3, 0.1, { color: TINT.iron });
    p.box(0, 1.3, 0, 1.28, 1.86, 0.16, { color: TINT.iron });
  });
}

function drawPosters(g) {
  const W = 256;
  const H = 384;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f1e2c2';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e07a2c';
  g.beginPath();
  g.arc(128, 128, 80, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f1e2c2';
  g.beginPath();
  g.arc(162, 104, 64, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2b1a12';
  g.font = `800 58px ${FONT}`;
  g.fillText('LUMEN', 128, 264);
  g.font = `600 20px ${FONT}`;
  g.fillText('COFFEE TILL LATE', 128, 314);
  g.fillRect(40, 340, 176, 5);
  g.save();
  g.translate(W, 0);
  g.fillStyle = '#17131a';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#5b3a2a';
  g.beginPath();
  g.moveTo(128, 62);
  g.lineTo(250, 300);
  g.lineTo(6, 300);
  g.closePath();
  g.fill();
  g.fillStyle = '#f7dfae';
  g.beginPath();
  g.arc(128, 70, 22, 0, Math.PI * 2);
  g.fill();
  g.font = `800 46px ${FONT}`;
  g.fillText('LAST', 128, 214);
  g.fillText('TRAIN', 128, 262);
  g.fillStyle = '#d9a45c';
  g.font = `600 18px ${FONT}`;
  g.fillText('KINO NOVA - NIGHTLY', 128, 336);
  g.restore();
  g.save();
  g.translate(W * 2, 0);
  g.fillStyle = '#c4452d';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#f4ead6';
  g.beginPath();
  g.moveTo(0, 250);
  g.bezierCurveTo(70, 200, 150, 300, 256, 236);
  g.lineTo(256, 384);
  g.lineTo(0, 384);
  g.closePath();
  g.fill();
  g.strokeStyle = '#f4ead6';
  g.lineWidth = 9;
  g.beginPath();
  g.ellipse(128, 112, 86, 34, -0.35, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#f4ead6';
  g.beginPath();
  g.arc(128, 112, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#7d2415';
  g.font = `800 60px ${FONT}`;
  g.fillText('ORBIT', 128, 310);
  g.font = `600 19px ${FONT}`;
  g.fillText('SPARKLING TEA', 128, 356);
  g.restore();
}

function at(matrix, x, y, z, u, v) {
  _a.set(x, y, z).applyMatrix4(matrix);
  return [_a.x, _a.y, _a.z, u, v];
}

function posterFaces(b, matrix, index) {
  const u0 = index / 3 + 0.004;
  const u1 = (index + 1) / 3 - 0.004;
  for (const side of [1, -1]) {
    const z = side * 0.087;
    _d.set(0, 0, side).transformDirection(matrix);
    const want = [_d.x, _d.y, _d.z];
    const p0 = at(matrix, -0.57 * side, 0.44, z, u0, 0);
    const p1 = at(matrix, 0.57 * side, 0.44, z, u1, 0);
    const p2 = at(matrix, 0.57 * side, 2.16, z, u1, 1);
    const p3 = at(matrix, -0.57 * side, 2.16, z, u0, 1);
    b.tri(p0, p1, p2, null, want);
    b.tri(p0, p2, p3, null, want);
  }
}

function flatQuad(b, x, y, z, hx, hz, theta) {
  const cs = Math.cos(theta);
  const sn = Math.sin(theta);
  const corner = (px, pz) => [x + px * cs + pz * sn, y, z - px * sn + pz * cs];
  b.quad(corner(-hx, -hz), corner(hx, -hz), corner(hx, hz), corner(-hx, hz), { normal: [0, 1, 0] });
}

export function buildFurniture(ctx) {
  const { geo, mat, palette } = ctx;
  const lens = new Color().copy(palette.TONE.sodium).multiplyScalar(8);
  const warm = new Color().copy(palette.TONE.shop).multiplyScalar(4.5);
  const led = new Color().setRGB(0.25, 1.0, 0.35).multiplyScalar(5);
  const protos = {
    lamp: lampProto(geo, lens),
    bin: binProto(geo),
    bench: benchProto(geo),
    slim: slimProto(geo),
    bollard: bollardProto(geo),
    glowpost: glowpostProto(geo, warm),
    hydrant: hydrantProto(geo),
    cabinet: cabinetProto(geo, led),
    rack: rackProto(geo),
    news: newsProto(geo),
    postbox: postboxProto(geo),
    planter: planterProto(geo),
    poster: posterProto(geo),
    bikeA: bikeProto(geo, TINT.red),
    bikeB: bikeProto(geo, TINT.cream),
  };
  const all = { paint: new geo.Builder(), metal: new geo.Builder(), glow: new geo.Builder() };
  const posters = new geo.Builder();
  const blobs = new geo.Builder();
  const pools = new geo.Builder();
  const counts = {};
  const matrix = new Matrix4();
  const lean = new Matrix4();

  function stamp(kind, x, z, theta, extra) {
    matrix.makeRotationY(theta);
    if (extra) matrix.multiply(extra);
    matrix.setPosition(x, C, z);
    const item = protos[kind];
    for (const key of Object.keys(all)) if (item[key]) all[key].add(item[key], matrix);
    counts[kind] = (counts[kind] || 0) + 1;
    return matrix;
  }

  function shadow(kind, x, z, theta) {
    const size = BLOB[kind];
    if (size) flatQuad(blobs, x, C + 0.012, z, size[0] / 2, size[1] / 2, theta);
  }

  for (const l of STREET_LAMPS) {
    stamp('lamp', l.x, l.z, Math.atan2(-l.arm[1], l.arm[0]));
    shadow('lamp', l.x, l.z, 0);
  }

  let bikes = 0;
  for (const [id, d, kind, arg] of STRIP_ITEMS) {
    const s = STRIP[id];
    const x = s.axis === 'x' ? s.dir * d : s.side * STRIP_LAT;
    const z = s.axis === 'x' ? s.side * STRIP_LAT : s.dir * d;
    const nx = s.axis === 'x' ? 0 : s.side;
    const nz = s.axis === 'x' ? s.side : 0;
    const theta = Math.atan2(nx, nz) + (kind === 'hydrant' ? Math.PI : 0);
    const m = stamp(kind, x, z, theta);
    shadow(kind, x, z, theta);
    if (kind === 'poster') posterFaces(posters, m, arg);
    if (kind === 'rack' && arg) {
      const tx = Math.cos(theta);
      const tz = -Math.sin(theta);
      const off = bikes % 2 ? -1.02 : 0.06;
      lean.makeRotationX(-0.13);
      stamp(bikes % 2 ? 'bikeB' : 'bikeA', x + tx * off + nx * 0.15, z + tz * off + nz * 0.15, theta, lean);
      bikes++;
    }
  }

  for (const [x, z, nx, nz, kind] of BAND_ITEMS) {
    const theta = Math.atan2(nx, nz);
    stamp(kind, x, z, theta);
    shadow(kind, x, z, theta);
    if (kind === 'glowpost') flatQuad(pools, x, C + 0.02, z, 1.5, 1.5, 0);
  }

  const group = new ctx.THREE.Group();
  group.name = 'street-furniture';
  const paint = new Mesh(all.paint.build(), mat.std('street', { vertexColors: true, roughness: 0.72 }));
  paint.name = 'street-furniture-paint';
  const metal = new Mesh(all.metal.build(), mat.std('street', { vertexColors: true, roughness: 0.38, metalness: 0.8 }));
  metal.name = 'street-furniture-metal';
  const glow = new Mesh(all.glow.build(), mat.glow({ vertexColors: true }));
  glow.name = 'street-furniture-glow';
  const posterMap = ctx.text.canvasTexture(768, 384, drawPosters);
  const posterMesh = new Mesh(posters.build(), mat.glow({ color: palette.TONE.tungsten, intensity: 0.85, map: posterMap }));
  posterMesh.name = 'street-posters';
  const blobMesh = new Mesh(blobs.build(), mat.blob({ opacity: 0.5 }));
  blobMesh.name = 'street-blobs';
  const poolMap = ctx.text.canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.12, '#c8c8c8');
    grad.addColorStop(0.45, '#4a4a4a');
    grad.addColorStop(1, '#000000');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const poolMesh = new Mesh(pools.build(), mat.additive({ color: palette.TONE.shop, intensity: 0.3, map: poolMap, glow: false, polygonOffset: 1 }));
  poolMesh.name = 'street-pools';
  group.add(paint, metal, glow, posterMesh, blobMesh, poolMesh);
  return { group, counts };
}
