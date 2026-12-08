import { KINEMATICS as K, LINES, SIGNAL, T, TRAIN } from '../config.js';

export { T };

export function mod(a, n) {
  return ((a % n) + n) % n;
}

const HALF = SIGNAL.cycle / 2;

export function signalAt(t) {
  const c = mod(t, SIGNAL.cycle);
  const phase = c < HALF ? 0 : 1;
  const u = c - phase * HALF;
  const lamp = u < SIGNAL.green ? 'G' : u < SIGNAL.green + SIGNAL.yellow ? 'Y' : 'R';
  const ped = u < SIGNAL.walk ? 'walk' : u < SIGNAL.walk + SIGNAL.flash ? 'flash' : 'dont';
  return {
    c,
    phase,
    u,
    ew: phase === 0 ? lamp : 'R',
    ns: phase === 1 ? lamp : 'R',
    walkEW: phase === 0 ? ped : 'dont',
    walkNS: phase === 1 ? ped : 'dont',
  };
}

export function lampFor(road, t) {
  return signalAt(t)[road];
}

export function phaseStart(road) {
  return road === 'ew' ? 0 : HALF;
}

export function timeToGreen(road, t) {
  const u = mod(t - phaseStart(road), SIGNAL.cycle);
  return u < SIGNAL.green ? 0 : SIGNAL.cycle - u;
}

export function greenLeft(road, t) {
  const u = mod(t - phaseStart(road), SIGNAL.cycle);
  return u < SIGNAL.green ? SIGNAL.green - u : 0;
}

export function walkLeft(dir, t) {
  const u = mod(t - phaseStart(dir), SIGNAL.cycle);
  return u < SIGNAL.walk ? SIGNAL.walk - u : 0;
}

export function crossingLeft(dir, t) {
  const u = mod(t - phaseStart(dir), SIGNAL.cycle);
  const end = SIGNAL.walk + SIGNAL.flash;
  return u < end ? end - u : 0;
}

export function nextWalk(dir, t) {
  const u = mod(t - phaseStart(dir), SIGNAL.cycle);
  return u < SIGNAL.walk ? t : t + SIGNAL.cycle - u;
}

function ramp(w, a) {
  const tj = K.jerkTime;
  if (w <= 0) return [0, 0];
  if (w < tj) return [(a * w * w * w) / (6 * tj), (a * w * w) / (2 * tj)];
  const r = w - tj;
  return [a * ((tj * tj) / 6 + (r * tj) / 2 + (r * r) / 2), a * (r + tj / 2)];
}

function profile(w, a) {
  const cap = K.vMax / a + K.jerkTime / 2;
  if (w <= cap) return ramp(w, a);
  const d = ramp(cap, a)[0];
  return [d + K.vMax * (w - cap), K.vMax];
}

function smooth(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export function doorWindow(id) {
  const L = LINES[id];
  return { open: K.doorDelay + K.doorTime, close: L.dwell - K.doorCloseBefore, shut: L.dwell - K.doorCloseBefore + K.doorTime };
}

export function trainAt(id, t) {
  const L = LINES[id];
  const u = mod(t - L.offset + K.lead, L.headway) - K.lead;
  let s;
  let v;
  let phase;
  if (u < 0) {
    const r = profile(-u, K.brake);
    s = -r[0];
    v = r[1];
    phase = 'arriving';
  } else if (u <= L.dwell) {
    s = 0;
    v = 0;
    phase = 'dwell';
  } else {
    const r = profile(u - L.dwell, K.accel);
    s = r[0];
    v = r[1];
    phase = 'departing';
  }
  const closeAt = L.dwell - K.doorCloseBefore;
  const doors = smooth(Math.min((u - K.doorDelay) / K.doorTime, (closeAt + K.doorTime - u) / K.doorTime));
  return {
    id,
    u,
    s,
    v,
    phase,
    pos: L.stop + L.dir * s,
    doors,
    stopTime: t - u,
    departTime: t - u + L.dwell,
    present: Math.abs(s) < 70,
  };
}

export function stopsIn(id) {
  const L = LINES[id];
  const out = [];
  for (let k = 0; k < T / L.headway; k++) out.push(mod(L.offset + k * L.headway, T));
  return out.sort((a, b) => a - b);
}

export function nextStop(id, t) {
  const L = LINES[id];
  const u = mod(t - L.offset, L.headway);
  return u === 0 ? t : t + L.headway - u;
}

export function doorPoint(id, i, inset = 0, out = { x: 0, y: 0, z: 0 }) {
  const L = LINES[id];
  const along = L.stop + TRAIN.doorOffsets[i];
  out.y = L.plat;
  if (L.axis === 'x') {
    out.x = along;
    out.z = L.platEdge + inset;
  } else {
    out.x = L.platEdge + inset;
    out.z = along;
  }
  return out;
}

export function trackPoint(id, along, lateral = 0, out = { x: 0, y: 0, z: 0 }) {
  const L = LINES[id];
  out.y = L.plat;
  if (L.axis === 'x') {
    out.x = along;
    out.z = L.track + lateral;
  } else {
    out.x = L.track + lateral;
    out.z = along;
  }
  return out;
}
