import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const icoCache = new Map();
const C = [0, 0, 0];
const S = [0, 0, 0, 0];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(a, b, v) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function noise3(x, y, z, s) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const a = mix(hash3(ix, iy, iz, s), hash3(ix + 1, iy, iz, s), ux);
  const b = mix(hash3(ix, iy + 1, iz, s), hash3(ix + 1, iy + 1, iz, s), ux);
  const c = mix(hash3(ix, iy, iz + 1, s), hash3(ix + 1, iy, iz + 1, s), ux);
  const d = mix(hash3(ix, iy + 1, iz + 1, s), hash3(ix + 1, iy + 1, iz + 1, s), ux);
  return mix(mix(a, b, uy), mix(c, d, uy), uz);
}

export function fbm3(x, y, z, s, octaves) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    v += amp * noise3(x * f, y * f, z * f, s + o * 19);
    total += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return v / total;
}

function unitIco(detail) {
  let u = icoCache.get(detail);
  if (!u) {
    const g = new IcosahedronGeometry(1, detail);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    const m = mergeVertices(g, 1e-4);
    u = { p: Array.from(m.attributes.position.array), i: Array.from(m.index.array) };
    icoCache.set(detail, u);
  }
  return u;
}

export function createWriter() {
  return { pos: [], nrm: [], col: [], sway: [], idx: [], n: 0 };
}

export function writerGeometry(w) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(w.pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(w.nrm, 3));
  g.setAttribute('color', new Float32BufferAttribute(w.col, 3));
  g.setAttribute('aSway', new Float32BufferAttribute(w.sway, 4));
  g.setIndex(w.idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

function push(w, x, y, z, nx, ny, nz) {
  w.pos.push(x, y, z);
  w.nrm.push(nx, ny, nz);
  w.col.push(C[0], C[1], C[2]);
  w.sway.push(S[0], S[1], S[2], S[3]);
  return w.n++;
}

export function blob(w, o) {
  const ico = unitIco(o.detail === undefined ? 3 : o.detail);
  const P = ico.p;
  const I = ico.i;
  const count = P.length / 3;
  const X = new Float32Array(count);
  const Y = new Float32Array(count);
  const Z = new Float32Array(count);
  const D = new Float32Array(count);
  const NX = new Float32Array(count);
  const NY = new Float32Array(count);
  const NZ = new Float32Array(count);
  const amp = o.amp === undefined ? 0.28 : o.amp;
  const freq = o.freq === undefined ? 1.6 : o.freq;
  const seed = o.seed | 0;
  const ry = o.ry === undefined ? o.r : o.ry;
  const lim = o.limit || null;
  for (let k = 0; k < count; k++) {
    const ux = P[k * 3];
    const uy = P[k * 3 + 1];
    const uz = P[k * 3 + 2];
    const n = amp === 0 ? 0.5 : fbm3(ux * freq + seed * 0.731, uy * freq + seed * 0.317, uz * freq - seed * 0.513, seed, 3);
    const s = 1 + amp * (n * 2 - 1);
    let x = o.x + ux * o.r * s;
    let y = o.y + uy * ry * s;
    let z = o.z + uz * o.r * s;
    if (lim) {
      const dx = x - lim.x;
      const dz = z - lim.z;
      const d = Math.hypot(dx, dz);
      if (d > lim.r) {
        x = lim.x + (dx * lim.r) / d;
        z = lim.z + (dz * lim.r) / d;
      }
      if (y < lim.y0) y = lim.y0;
      if (y > lim.y1) y = lim.y1;
    }
    X[k] = x;
    Y[k] = y;
    Z[k] = z;
    D[k] = n;
  }
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f];
    const b = I[f + 1];
    const c = I[f + 2];
    const e1x = X[b] - X[a];
    const e1y = Y[b] - Y[a];
    const e1z = Z[b] - Z[a];
    const e2x = X[c] - X[a];
    const e2y = Y[c] - Y[a];
    const e2z = Z[c] - Z[a];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    NX[a] += nx;
    NY[a] += ny;
    NZ[a] += nz;
    NX[b] += nx;
    NY[b] += ny;
    NZ[b] += nz;
    NX[c] += nx;
    NY[c] += ny;
    NZ[c] += nz;
  }
  const base = w.n;
  const soft = o.soft === undefined ? 0.35 : o.soft;
  for (let k = 0; k < count; k++) {
    const len = Math.hypot(NX[k], NY[k], NZ[k]) || 1;
    let nx = mix(NX[k] / len, P[k * 3], soft);
    let ny = mix(NY[k] / len, P[k * 3 + 1], soft);
    let nz = mix(NZ[k] / len, P[k * 3 + 2], soft);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    o.shade(C, X[k], Y[k], Z[k], D[k]);
    o.sway(S, X[k], Y[k], Z[k], k);
    push(w, X[k], Y[k], Z[k], nx, ny, nz);
  }
  for (let f = 0; f < I.length; f++) w.idx.push(base + I[f]);
}

export function tube(w, pts, seg, shade, sway) {
  const base = w.n;
  const last = pts.length - 1;
  let ux = 0;
  let uy = 0;
  let uz = 0;
  for (let i = 0; i <= last; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(last, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    if (i === 0) {
      if (Math.abs(tx) < 0.9) {
        ux = 0;
        uy = tz;
        uz = -ty;
      } else {
        ux = -ty;
        uy = tx;
        uz = 0;
      }
    }
    const dot = ux * tx + uy * ty + uz * tz;
    ux -= tx * dot;
    uy -= ty * dot;
    uz -= tz * dot;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    for (let j = 0; j < seg; j++) {
      const ang = (j / seg) * TAU;
      const co = Math.cos(ang);
      const si = Math.sin(ang);
      const nx = co * ux + si * vx;
      const ny = co * uy + si * vy;
      const nz = co * uz + si * vz;
      const x = p[0] + nx * p[3];
      const y = p[1] + ny * p[3];
      const z = p[2] + nz * p[3];
      shade(C, x, y, z, i / last);
      sway(S, x, y, z);
      push(w, x, y, z, nx, ny, nz);
    }
  }
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < seg; j++) {
      const a = base + i * seg + j;
      const b = base + i * seg + ((j + 1) % seg);
      const c = base + (i + 1) * seg + ((j + 1) % seg);
      const d = base + (i + 1) * seg + j;
      w.idx.push(a, b, c, a, c, d);
    }
  }
}

export function roundBox(w, o) {
  const x0 = o.min[0];
  const y0 = o.min[1];
  const z0 = o.min[2];
  const x1 = o.max[0];
  const y1 = o.max[1];
  const z1 = o.max[2];
  const r = o.r;
  const step = o.step || 0.14;
  const amp = o.amp || 0;
  const freq = o.freq || 3;
  const seed = o.seed | 0;
  function face(ox, oy, oz, ax, ay, az, la, bx, by, bz, lb) {
    const na = Math.max(1, Math.round(la / step));
    const nb = Math.max(1, Math.round(lb / step));
    const base = w.n;
    for (let j = 0; j <= nb; j++) {
      for (let i = 0; i <= na; i++) {
        const fa = (la * i) / na;
        const fb = (lb * j) / nb;
        const px = ox + ax * fa + bx * fb;
        const py = oy + ay * fa + by * fb;
        const pz = oz + az * fa + bz * fb;
        const qx = Math.min(x1 - r, Math.max(x0 + r, px));
        const qy = Math.min(y1 - r, py);
        const qz = Math.min(z1 - r, Math.max(z0 + r, pz));
        let nx = px - qx;
        let ny = py - qy;
        let nz = pz - qz;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;
        let x = qx + nx * r;
        let y = qy + ny * r;
        let z = qz + nz * r;
        const n = fbm3(x * freq, y * freq, z * freq, seed, 3);
        const d = py <= y0 + 1e-6 ? 0 : amp * (n * 2 - 1);
        x += nx * d;
        y += ny * d;
        z += nz * d;
        o.shade(C, x, y, z, n, (y - y0) / (y1 - y0));
        o.sway(S, x, y, z);
        push(w, x, y, z, nx, ny, nz);
      }
    }
    for (let j = 0; j < nb; j++) {
      for (let i = 0; i < na; i++) {
        const a = base + j * (na + 1) + i;
        const b = a + 1;
        const c = a + na + 2;
        const d = a + na + 1;
        w.idx.push(a, b, c, a, c, d);
      }
    }
  }
  face(x0, y1, z0, 0, 0, 1, z1 - z0, 1, 0, 0, x1 - x0);
  face(x1, y0, z0, 0, 1, 0, y1 - y0, 0, 0, 1, z1 - z0);
  face(x0, y0, z0, 0, 0, 1, z1 - z0, 0, 1, 0, y1 - y0);
  face(x0, y0, z1, 1, 0, 0, x1 - x0, 0, 1, 0, y1 - y0);
  face(x0, y0, z0, 0, 1, 0, y1 - y0, 1, 0, 0, x1 - x0);
}

function leafTone(out, tone, x, y, z, n, seed) {
  const m = smooth(0.32, 0.68, fbm3(x * 0.9, y * 0.9, z * 0.9, seed + 5, 2));
  const g = tone.accent > 0 ? tone.accent * smooth(0.48, 0.7, fbm3(x * 0.55 + 9.1, y * 0.55, z * 0.55 - 4.7, seed + 9, 2)) : 0;
  const lump = mix(0.55, 1.15, smooth(0.36, 0.64, n));
  for (let c = 0; c < 3; c++) out[c] = mix(mix(tone.a[c], tone.b[c], m), tone.c[c], g) * lump;
}

function barkTone(out, tone, x, y, z, seed) {
  const m = smooth(0.38, 0.68, fbm3(x * 5.1, y * 1.5, z * 5.1, seed, 3));
  const k = 0.82 + 0.36 * noise3(x * 19, y * 8, z * 19, seed + 3);
  for (let c = 0; c < 3; c++) out[c] = mix(tone.a[c], tone.b[c], m) * k;
}

function limb(w, rng, start, az, el, length, r0, r1, steps, lift, wander, shade, sway) {
  let dx = Math.cos(az) * Math.cos(el);
  let dy = Math.sin(el);
  let dz = Math.sin(az) * Math.cos(el);
  let x = start[0];
  let y = start[1];
  let z = start[2];
  const pts = [[x, y, z, r0]];
  for (let k = 1; k <= steps; k++) {
    const seg = length / steps;
    x += dx * seg;
    y += dy * seg;
    z += dz * seg;
    pts.push([x, y, z, mix(r0, r1, k / steps)]);
    dx += rng.range(-wander, wander);
    dy += lift;
    dz += rng.range(-wander, wander);
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
  }
  tube(w, pts, 6, shade, sway);
  return pts;
}

function clusters(rng, masses, o, put) {
  for (const m of masses) {
    if (!m.tufts) continue;
    let ax = m.x - o.cx;
    let ay = (m.y - o.cy) * 0.8 + o.lift;
    let az = m.z - o.cz;
    const al = Math.hypot(ax, ay, az) || 1;
    ax /= al;
    ay /= al;
    az /= al;
    let ux = -az;
    let uy = 0;
    let uz = ax;
    if (Math.abs(ay) > 0.9) {
      ux = 0;
      uy = az;
      uz = -ay;
    }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ay * uz - az * uy;
    const vy = az * ux - ax * uz;
    const vz = ax * uy - ay * ux;
    const turn = rng.range(0, TAU);
    for (let j = 0; j < m.tufts; j++) {
      const c = 1 - ((j + rng.range(0.25, 0.75)) / m.tufts) * o.cover;
      const s = Math.sqrt(Math.max(0, 1 - c * c));
      const a = turn + j * 2.39996 + rng.range(-0.25, 0.25);
      const co = Math.cos(a) * s;
      const si = Math.sin(a) * s;
      const r = rng.range(o.size[0], o.size[1]);
      const ry = r * rng.range(0.62, 0.8);
      let x = m.x + (ax * c + ux * co + vx * si) * m.r * 0.9;
      let y = m.y + (ay * c + uy * co + vy * si) * m.ry * 0.9;
      let z = m.z + (az * c + uz * co + vz * si) * m.r * 0.9;
      const hx = x - o.x;
      const hz = z - o.z;
      const hd = Math.hypot(hx, hz);
      const room = o.radius - r * 1.25;
      if (hd > room) {
        x = o.x + (hx * room) / hd;
        z = o.z + (hz * room) / hd;
      }
      y = Math.min(o.top - ry * 1.3, Math.max(o.bottom + ry * 1.3, y));
      put(x, y, z, r, ry);
    }
  }
}

export function streetTree(bark, leaf, rng, o) {
  const y0 = o.y;
  const top = o.top;
  const bottom = o.bottom;
  const R = o.radius;
  const seed = o.seed | 0;
  const phase = rng.range(0, TAU);
  const span = top - bottom;
  const cy = bottom + span * 0.5;
  const leanX = rng.range(-0.14, 0.14);
  const leanZ = rng.range(-0.14, 0.14);
  const cx = o.x + leanX;
  const cz = o.z + leanZ;
  const height = top - y0;
  const bend = (y) => o.sway * Math.pow(clamp01((y - y0) / height), 1.8);
  const barkShade = (out, x, y, z) => {
    barkTone(out, o.bark, x, y, z, seed);
    const shade = mix(1, 0.5, smooth(bottom - 0.9, bottom + 0.4, y)) * mix(0.7, 1, smooth(y0, y0 + 0.5, y));
    out[0] *= shade;
    out[1] *= shade;
    out[2] *= shade;
  };
  const barkSway = (out, x, y) => {
    out[0] = bend(y);
    out[1] = phase;
    out[2] = 0;
    out[3] = 0;
  };
  const forkY = y0 + rng.range(2.7, 3.05);
  const wobble = rng.range(0, TAU);
  const trunk = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const y = y0 - 0.06 + (forkY - y0 + 0.06) * f;
    const r = (0.185 - 0.065 * f + Math.exp(-f * 10) * 0.035) * o.girth;
    const wob = Math.sin(f * 3.4 + wobble) * 0.05 * f;
    trunk.push([o.x + leanX * f * f * 0.6 + wob, y, o.z + leanZ * f * f * 0.6 - wob * 0.6, r]);
  }
  tube(bark, trunk, 9, barkShade, barkSway);
  const crown = trunk[steps];
  const limbs = rng.int(3, 4);
  const turn = rng.range(0, TAU);
  for (let i = 0; i < limbs; i++) {
    const az = turn + (i / limbs) * TAU + rng.range(-0.3, 0.3);
    const pts = limb(bark, rng, [crown[0], crown[1] - 0.14, crown[2]], az, rng.range(0.82, 1.02), rng.range(2.0, 2.5), 0.092 * o.girth, 0.03, 5, 0.17, 0.1, barkShade, barkSway);
    const from = pts[3];
    limb(bark, rng, [from[0], from[1], from[2]], az + rng.sign() * rng.range(0.6, 0.9), rng.range(0.45, 0.65), rng.range(1.1, 1.5), 0.045, 0.014, 3, 0.2, 0.08, barkShade, barkSway);
  }
  limb(bark, rng, [crown[0], crown[1] - 0.1, crown[2]], rng.range(0, TAU), 1.4, rng.range(2.2, 2.6), 0.105 * o.girth, 0.03, 5, 0.1, 0.07, barkShade, barkSway);

  const k = R / 2.1;
  const v = span / 3.65;
  const lim = { x: o.x, z: o.z, r: R + 0.05, y0: bottom, y1: top };
  const depth = (x, y, z) => mix(0.46, 1, smooth(bottom, cy + span * 0.25, y)) * mix(0.72, 1, smooth(R * 0.3, R * 0.95, Math.hypot(x - cx, z - cz)));
  const massShade = (out, x, y, z, n) => {
    leafTone(out, o.tone, x, y, z, n, seed);
    const ao = depth(x, y, z) * 0.6;
    out[0] *= ao;
    out[1] *= ao;
    out[2] *= ao;
  };
  let index = 0;
  const flutter = (id) => {
    const blobPhase = rng.range(0, TAU);
    return (out, x, y, z, i) => {
      out[0] = bend(y);
      out[1] = phase;
      out[2] = 0.45 + 0.55 * hash3(i, id, 7, 3);
      out[3] = blobPhase;
    };
  };
  const masses = [];
  const mass = (dx, dy, dz, r, ry, tufts) => {
    const id = seed * 31 + index;
    index++;
    const m = { x: cx + dx * k, y: cy + dy * v, z: cz + dz * k, r: r * k, ry: ry * v, tufts };
    masses.push(m);
    blob(leaf, { x: m.x, y: m.y, z: m.z, r: m.r, ry: m.ry, amp: 0.2, freq: 1.4, seed: id, detail: 1, limit: lim, shade: massShade, sway: flutter(id) });
  };
  const tuft = (x, y, z, r, ry, detail) => {
    const id = seed * 31 + index;
    index++;
    const tint = rng.range(0.8, 1.22);
    blob(leaf, {
      x,
      y,
      z,
      r,
      ry,
      amp: 0.36,
      freq: 2.5,
      seed: id,
      detail,
      soft: 0.45,
      limit: lim,
      shade: (out, px, py, pz, n) => {
        leafTone(out, o.tone, px, py, pz, n, seed);
        const h = clamp01(((py - y) / ry) * 0.5 + 0.5);
        const ao = depth(px, py, pz) * mix(0.5, 1.12, smooth(0.15, 0.8, h)) * tint;
        out[0] *= ao;
        out[1] *= ao;
        out[2] *= ao;
      },
      sway: flutter(id),
    });
  };
  mass(0, -0.05, 0, 1.25, 1.15, 0);
  const rings = [
    { n: 5, dist: 0.9 * rng.range(0.92, 1.08), y: -0.8, r: 0.86, ry: 0.72, tufts: 7 },
    { n: 6, dist: 1.05 * rng.range(0.94, 1.03), y: -0.02 + rng.range(-0.12, 0.12), r: 0.95, ry: 0.86, tufts: 8 },
    { n: 4, dist: 0.6 * rng.range(0.9, 1.1), y: 0.86, r: 0.82, ry: 0.72, tufts: 6 },
  ];
  for (const ring of rings) {
    const a0 = rng.range(0, TAU);
    for (let i = 0; i < ring.n; i++) {
      const a = a0 + (i / ring.n) * TAU + rng.range(-0.18, 0.18);
      const d = ring.dist * rng.range(0.9, 1.08);
      mass(Math.cos(a) * d, ring.y + rng.range(-0.14, 0.14), Math.sin(a) * d, ring.r * rng.range(0.9, 1.08), ring.ry * rng.range(0.92, 1.06), ring.tufts);
    }
  }
  mass(rng.range(-0.15, 0.15), 1.2, rng.range(-0.15, 0.15), 0.68, 0.52, 6);
  clusters(rng, masses, { cx, cy, cz, lift: 0.5, x: o.x, z: o.z, radius: R + 0.02, top, bottom, size: [0.2 * k, 0.37 * k], cover: 1.25 }, (x, y, z, r, ry) => tuft(x, y, z, r, ry, 1));
  const extra = rng.int(4, 6);
  for (let i = 0; i < extra; i++) {
    const a = rng.range(0, TAU);
    const d = rng.range(1.42, 1.6) * k;
    const r = rng.range(0.4, 0.52) * k;
    const ry = rng.range(0.3, 0.4) * v;
    const y = Math.min(top - ry * 1.3, Math.max(bottom + ry * 1.3, cy + rng.range(-0.8, 0.7) * v));
    tuft(cx + Math.cos(a) * d, y, cz + Math.sin(a) * d, r, ry, 1);
  }
}

export function pineTree(bark, leaf, rng, o) {
  const y0 = o.y;
  const seed = o.seed | 0;
  const phase = rng.range(0, TAU);
  const top = o.top;
  const height = top - y0;
  const bend = (y) => o.sway * Math.pow(clamp01((y - y0) / height), 1.8);
  const barkShade = (out, x, y, z) => {
    barkTone(out, o.bark, x, y, z, seed);
    const shade = mix(0.75, 1, smooth(y0, y0 + 0.6, y));
    out[0] *= shade;
    out[1] *= shade;
    out[2] *= shade;
  };
  const barkSway = (out, x, y) => {
    out[0] = bend(y);
    out[1] = phase;
    out[2] = 0;
    out[3] = 0;
  };
  const forkY = o.fork;
  const curve = rng.range(0, TAU);
  const reach = rng.range(0.1, 0.17);
  const trunk = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const y = y0 - 0.1 + (forkY - y0 + 0.1) * f;
    const r = 0.118 - 0.045 * f + Math.exp(-f * 16) * 0.05;
    const off = Math.sin(f * Math.PI * 1.15) * reach;
    trunk.push([o.x + Math.cos(curve) * off, y, o.z + Math.sin(curve) * off, r]);
  }
  tube(bark, trunk, 8, barkShade, barkSway);
  const crown = trunk[steps];
  const limbs = 5;
  const turn = rng.range(0, TAU);
  for (let i = 0; i < limbs; i++) {
    const az = turn + (i / limbs) * TAU + rng.range(-0.25, 0.25);
    limb(bark, rng, [crown[0], crown[1] - 0.06, crown[2]], az, rng.range(0.5, 0.75), rng.range(0.85, 1.05), 0.05, 0.016, 4, 0.16, 0.06, barkShade, barkSway);
  }
  limb(bark, rng, [crown[0], crown[1] - 0.05, crown[2]], rng.range(0, TAU), 1.45, 1.1, 0.06, 0.02, 3, 0.05, 0.04, barkShade, barkSway);

  const cx = crown[0];
  const cz = crown[2];
  const lim = { x: o.x, z: o.z, r: o.radius, y0: forkY + 0.12, y1: top };
  const mid = forkY + (top - forkY) * 0.55;
  let index = 0;
  const masses = [];
  const put = (x, y, z, r, ry, tufts, detail, gain) => {
    const blobPhase = rng.range(0, TAU);
    const id = seed * 37 + index;
    index++;
    if (tufts) masses.push({ x, y, z, r, ry, tufts });
    blob(leaf, {
      x,
      y,
      z,
      r,
      ry,
      amp: 0.32,
      freq: 1.9,
      seed: id,
      detail,
      soft: 0.4,
      limit: lim,
      shade: (out, px, py, pz, n) => {
        leafTone(out, o.tone, px, py, pz, n, seed);
        const ao = mix(1, 0.6, smooth(mid, top, py)) * gain;
        out[0] *= ao;
        out[1] *= ao;
        out[2] *= ao;
      },
      sway: (out, px, py, pz, i) => {
        out[0] = bend(py);
        out[1] = phase;
        out[2] = 0.5 + 0.5 * hash3(i, id, 5, 1);
        out[3] = blobPhase;
      },
    });
  };
  const body = top - forkY;
  put(cx, forkY + body * 0.6, cz, 0.8, body * 0.27, 8, 1, 0.66);
  const a0 = rng.range(0, TAU);
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * TAU + rng.range(-0.2, 0.2);
    const d = rng.range(0.56, 0.68);
    put(cx + Math.cos(a) * d, forkY + body * rng.range(0.4, 0.5), cz + Math.sin(a) * d, rng.range(0.5, 0.6), body * rng.range(0.15, 0.19), 6, 1, 0.66);
  }
  const a1 = rng.range(0, TAU);
  for (let i = 0; i < 3; i++) {
    const a = a1 + (i / 3) * TAU + rng.range(-0.3, 0.3);
    put(cx + Math.cos(a) * 0.3, forkY + body * rng.range(0.76, 0.82), cz + Math.sin(a) * 0.3, rng.range(0.4, 0.48), body * 0.14, 4, 1, 0.66);
  }
  clusters(rng, masses.slice(), { cx, cy: forkY + body * 0.52, cz, lift: 0.22, x: o.x, z: o.z, radius: o.radius, top, bottom: lim.y0, size: [0.15, 0.27], cover: 1.3 }, (x, y, z, r, ry) => put(x, y, z, r, ry, 0, 1, rng.range(0.85, 1.25)));
}

export function hedge(w, min, max, seed, tone) {
  roundBox(w, {
    min,
    max,
    r: 0.13,
    step: 0.12,
    amp: 0.035,
    freq: 5.5,
    seed,
    shade: (out, x, y, z, n, h) => {
      const m = smooth(0.3, 0.7, fbm3(x * 1.3, y * 1.3, z * 1.3, seed + 5, 2));
      const k = mix(0.38, 1, smooth(0.05, 0.85, h)) * mix(0.6, 1.15, smooth(0.36, 0.64, n));
      for (let c = 0; c < 3; c++) out[c] = mix(tone.a[c], tone.b[c], m) * k;
    },
    sway: (out, x, y, z) => {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0.22 * smooth(min[1] + 0.2, max[1], y);
      out[3] = x * 1.7 + z * 2.3;
    },
  });
}

export function shrub(w, rng, x, y, z, r, tone, seed) {
  const blobPhase = rng.range(0, TAU);
  blob(w, {
    x,
    y: y + r * 0.82,
    z,
    r,
    ry: r * rng.range(0.9, 1.02),
    amp: 0.14,
    freq: 3.1,
    seed,
    detail: 3,
    soft: 0.5,
    shade: (out, px, py, pz, n) => {
      leafTone(out, tone, px * 2.2, py * 2.2, pz * 2.2, n, seed);
      const k = mix(0.4, 1, smooth(y, y + r * 1.5, py));
      out[0] *= k;
      out[1] *= k;
      out[2] *= k;
    },
    sway: (out, px, py) => {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0.3 * smooth(y, y + r * 1.6, py);
      out[3] = blobPhase;
    },
  });
}

export function flowerClump(w, rng, x, y, z, size, tone, petal, seed) {
  const blobPhase = rng.range(0, TAU);
  const high = size * rng.range(0.62, 0.9);
  blob(w, {
    x,
    y: y + high * 0.25,
    z,
    r: size,
    ry: high,
    amp: 0.3,
    freq: 2.4,
    seed,
    detail: 1,
    soft: 0.4,
    shade: (out, px, py, pz, n) => {
      leafTone(out, tone, px * 3, py * 3, pz * 3, n, seed);
      const k = mix(0.45, 1, smooth(y, y + high, py));
      out[0] *= k;
      out[1] *= k;
      out[2] *= k;
    },
    sway: (out, px, py) => {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0.35 * smooth(y, y + high, py);
      out[3] = blobPhase;
    },
  });
  if (!petal) return;
  const heads = rng.int(4, 8);
  for (let i = 0; i < heads; i++) {
    const a = rng.range(0, TAU);
    const d = size * Math.sqrt(rng.next()) * 0.82;
    const lift = high * Math.sqrt(Math.max(0, 1 - (d * d) / (size * size)));
    const tint = rng.range(0.75, 1.15);
    const hr = rng.range(0.034, 0.055);
    blob(w, {
      x: x + Math.cos(a) * d,
      y: y + high * 0.25 + lift + hr * 0.4,
      z: z + Math.sin(a) * d,
      r: hr,
      ry: hr * 0.7,
      amp: 0,
      seed: seed + i,
      detail: 0,
      soft: 0.2,
      shade: (out) => {
        out[0] = petal[0] * tint;
        out[1] = petal[1] * tint;
        out[2] = petal[2] * tint;
      },
      sway: (out) => {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0.38;
        out[3] = blobPhase + i;
      },
    });
  }
}

export function grassTuft(w, rng, x, y, z, size, tone, seed) {
  const blobPhase = rng.range(0, TAU);
  const high = size * rng.range(2.1, 2.9);
  blob(w, {
    x,
    y: y + high * 0.42,
    z,
    r: size,
    ry: high * 0.62,
    amp: 0.42,
    freq: 3.4,
    seed,
    detail: 1,
    soft: 0.3,
    shade: (out, px, py, pz, n) => {
      leafTone(out, tone, px * 3, py * 3, pz * 3, n, seed);
      const k = mix(0.4, 1.1, smooth(y, y + high, py));
      out[0] *= k;
      out[1] *= k;
      out[2] *= k;
    },
    sway: (out, px, py) => {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0.9 * smooth(y, y + high, py);
      out[3] = blobPhase;
    },
  });
}
