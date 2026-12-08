import { BufferGeometry, Float32BufferAttribute } from 'three';
import { VOIDS, SOLIDS, LEVEL, ZONES } from '../config.js';

const EPS = 1e-7;
const SPLIT_EPS = 1e-6;

export const KIND = { floor: 0, ceil: 1, wall: 2, slope: 3 };

export function voidById(id) {
  const v = VOIDS.find((o) => o.id === id);
  if (!v) throw new Error(`unknown void ${id}`);
  return v;
}

function boxFaces(min, max) {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  return [
    { n: [1, 0, 0], pts: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]] },
    { n: [-1, 0, 0], pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] },
    { n: [0, 1, 0], pts: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] },
    { n: [0, -1, 0], pts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] },
    { n: [0, 0, 1], pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
    { n: [0, 0, -1], pts: [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]] },
  ];
}

function planeDist(pl, p) {
  return pl[0] * p[0] + pl[1] * p[1] + pl[2] * p[2] + pl[3];
}

function clipPoly(pts, pl, cuts) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const da = planeDist(pl, a);
    const db = planeDist(pl, b);
    if (da <= EPS) {
      out.push(a);
      if (da >= -EPS && cuts) cuts.push(a);
    }
    if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
      const t = da / (da - db);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      out.push(p);
      if (cuts) cuts.push(p);
    }
  }
  return out.length >= 3 ? out : null;
}

function orderCap(cuts, pl) {
  const pts = [];
  for (const p of cuts) {
    if (!pts.some((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-5)) pts.push(p);
  }
  if (pts.length < 3) return null;
  const n = [pl[0], pl[1], pl[2]];
  const h = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let u = [n[1] * h[2] - n[2] * h[1], n[2] * h[0] - n[0] * h[2], n[0] * h[1] - n[1] * h[0]];
  const ul = Math.hypot(u[0], u[1], u[2]);
  u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const c = [0, 0, 0];
  for (const p of pts) {
    c[0] += p[0] / pts.length;
    c[1] += p[1] / pts.length;
    c[2] += p[2] / pts.length;
  }
  const ang = (p) => Math.atan2((p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1] + (p[2] - c[2]) * v[2], (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1] + (p[2] - c[2]) * u[2]);
  return pts.slice().sort((a, b) => ang(a) - ang(b));
}

export function polyhedron(v, extraPlanes = []) {
  let faces = boxFaces(v.min, v.max);
  const planes = [...(v.planes || []), ...extraPlanes];
  for (const pl of planes) {
    const cuts = [];
    const next = [];
    for (const f of faces) {
      const pts = clipPoly(f.pts, pl, cuts);
      if (pts) next.push({ n: f.n, pts });
    }
    const cap = orderCap(cuts, pl);
    if (cap) next.push({ n: [pl[0], pl[1], pl[2]], pts: cap, cap: true });
    faces = next;
  }
  return faces;
}

export function kindOf(n) {
  if (n[1] > 0.95) return 'ceil';
  if (n[1] < -0.95) return 'floor';
  if (Math.abs(n[1]) < 0.3) return 'wall';
  return 'slope';
}

function voidPlanes(v) {
  const planes = [
    [1, 0, 0, -v.max[0]],
    [-1, 0, 0, v.min[0]],
    [0, 1, 0, -v.max[1]],
    [0, -1, 0, v.min[1]],
    [0, 0, 1, -v.max[2]],
    [0, 0, -1, v.min[2]],
  ];
  for (const pl of v.planes || []) planes.push(pl);
  return planes;
}

function polyArea(pts) {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const ux = pts[i][0] - pts[0][0];
    const uy = pts[i][1] - pts[0][1];
    const uz = pts[i][2] - pts[0][2];
    const vx = pts[i + 1][0] - pts[0][0];
    const vy = pts[i + 1][1] - pts[0][1];
    const vz = pts[i + 1][2] - pts[0][2];
    x += uy * vz - uz * vy;
    y += uz * vx - ux * vz;
    z += ux * vy - uy * vx;
  }
  return Math.hypot(x, y, z) / 2;
}

function splitPoly(pts, pl) {
  const front = [];
  const back = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const da = planeDist(pl, a);
    const db = planeDist(pl, b);
    const sa = da > SPLIT_EPS ? 1 : da < -SPLIT_EPS ? -1 : 0;
    const sb = db > SPLIT_EPS ? 1 : db < -SPLIT_EPS ? -1 : 0;
    if (sa >= 0) front.push(a);
    if (sa <= 0) back.push(a);
    if (sa * sb < 0) {
      const t = da / (da - db);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      front.push(p);
      back.push(p);
    }
  }
  return {
    front: front.length >= 3 && polyArea(front) > 1e-7 ? front : null,
    back: back.length >= 3 && polyArea(back) > 1e-7 ? back : null,
  };
}

function subtractVoid(n, pts, other, wins) {
  let inside = [pts];
  const kept = [];
  for (const pl of voidPlanes(other)) {
    const dot = n[0] * pl[0] + n[1] * pl[1] + n[2] * pl[2];
    if (Math.abs(Math.abs(dot) - 1) < 1e-6 && Math.abs(planeDist(pl, pts[0])) < SPLIT_EPS) {
      if (dot > 0 && wins) return [pts];
      continue;
    }
    const next = [];
    for (const p of inside) {
      const s = splitPoly(p, pl);
      if (s.front) kept.push(s.front);
      if (s.back) next.push(s.back);
    }
    inside = next;
    if (inside.length === 0) break;
  }
  return kept;
}

let shellCache = null;

function buildShells() {
  const all = VOIDS.map((v, vi) => {
    const yMax = v.open ? LEVEL.street : null;
    const extra = yMax === null ? [] : [[0, 1, 0, -yMax]];
    const faces = polyhedron(v, extra).filter((f) => !(yMax !== null && f.cap && f.n[1] === 1 && f.n[0] === 0));
    const out = [];
    for (const f of faces) {
      let pieces = [f.pts];
      VOIDS.forEach((other, oi) => {
        if (oi === vi || pieces.length === 0) return;
        pieces = pieces.flatMap((p) => subtractVoid(f.n, p, other, vi < oi));
      });
      for (const pts of pieces) out.push({ n: f.n, pts, kind: kindOf(f.n) });
    }
    return out;
  });
  const verts = [];
  const seen = new Set();
  for (const faces of all) {
    for (const f of faces) {
      for (const p of f.pts) {
        const key = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)},${Math.round(p[2] * 1e4)}`;
        if (!seen.has(key)) {
          seen.add(key);
          verts.push(p);
        }
      }
    }
  }
  for (const faces of all) {
    for (const f of faces) {
      const ring = [];
      const n = f.pts.length;
      for (let i = 0; i < n; i++) {
        const a = f.pts[i];
        const b = f.pts[(i + 1) % n];
        const ex = b[0] - a[0];
        const ey = b[1] - a[1];
        const ez = b[2] - a[2];
        const len2 = ex * ex + ey * ey + ez * ez;
        const on = [];
        for (const q of verts) {
          const qx = q[0] - a[0];
          const qy = q[1] - a[1];
          const qz = q[2] - a[2];
          const t = (qx * ex + qy * ey + qz * ez) / len2;
          if (t <= 1e-5 || t >= 1 - 1e-5) continue;
          const dx = qx - ex * t;
          const dy = qy - ey * t;
          const dz = qz - ez * t;
          if (dx * dx + dy * dy + dz * dz < 1e-9) on.push([t, q]);
        }
        on.sort((p, q) => p[0] - q[0]);
        ring.push(a);
        for (const o of on) ring.push(o[1]);
      }
      f.ring = ring;
    }
  }
  const byId = {};
  VOIDS.forEach((v, i) => {
    byId[v.id] = all[i];
  });
  return byId;
}

export function shellFaces(idOrVoid, opts = {}) {
  const id = typeof idOrVoid === 'string' ? idOrVoid : idOrVoid.id;
  if (!shellCache) shellCache = buildShells();
  const faces = shellCache[id];
  if (!faces) throw new Error(`unknown void ${id}`);
  return faces.filter((f) => !opts.kinds || opts.kinds.includes(f.kind));
}

export function shellGeometry(idOrVoid, opts = {}) {
  const faces = shellFaces(idOrVoid, opts).slice().sort((a, b) => KIND[a.kind] - KIND[b.kind]);
  const pos = [];
  const nrm = [];
  const uv = [];
  const geo = new BufferGeometry();
  let start = 0;
  let current = -1;
  let count = 0;
  const flush = () => {
    if (current >= 0 && count > 0) geo.addGroup(start, count, current);
  };
  for (const f of faces) {
    const k = KIND[f.kind];
    if (k !== current) {
      flush();
      current = k;
      start = pos.length / 3;
      count = 0;
    }
    const horizontal = Math.abs(f.n[1]) > 0.3;
    const alongZ = Math.abs(f.n[0]) > Math.abs(f.n[2]);
    const ring = f.ring || f.pts;
    const c = [0, 0, 0];
    for (const p of f.pts) {
      c[0] += p[0] / f.pts.length;
      c[1] += p[1] / f.pts.length;
      c[2] += p[2] / f.pts.length;
    }
    for (let i = 0; i < ring.length; i++) {
      for (const p of [c, ring[(i + 1) % ring.length], ring[i]]) {
        pos.push(p[0], p[1], p[2]);
        nrm.push(-f.n[0], -f.n[1], -f.n[2]);
        if (horizontal) uv.push(p[0], p[2]);
        else uv.push(alongZ ? p[2] : p[0], p[1]);
        count++;
      }
    }
  }
  flush();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

export function stencilSolidGeometry() {
  const pos = [];
  const fan = (pts, inward) => {
    for (let i = 1; i < pts.length - 1; i++) {
      const tri = inward ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]];
      for (const p of tri) pos.push(p[0], p[1], p[2]);
    }
  };
  for (const s of SOLIDS) for (const f of boxFaces(s.min, s.max)) fan(f.pts, false);
  for (const v of VOIDS) for (const f of polyhedron(v)) fan(f.pts, true);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.computeBoundingSphere();
  return geo;
}

export function sdVoid(v, x, y, z) {
  const qx = Math.abs(x - (v.min[0] + v.max[0]) * 0.5) - (v.max[0] - v.min[0]) * 0.5;
  const qy = Math.abs(y - (v.min[1] + v.max[1]) * 0.5) - (v.max[1] - v.min[1]) * 0.5;
  const qz = Math.abs(z - (v.min[2] + v.max[2]) * 0.5) - (v.max[2] - v.min[2]) * 0.5;
  let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
  if (v.planes) {
    for (const pl of v.planes) d = Math.max(d, pl[0] * x + pl[1] * y + pl[2] * z + pl[3]);
  }
  return d;
}

export function sdVoids(x, y, z, exceptId = null) {
  let d = 1e9;
  for (const v of VOIDS) {
    if (v.id === exceptId) continue;
    const s = sdVoid(v, x, y, z);
    if (s < d) d = s;
  }
  return d;
}

export function voidAt(x, y, z, margin = 0) {
  let best = null;
  let bd = margin;
  for (const v of VOIDS) {
    const s = sdVoid(v, x, y, z);
    if (s < bd) {
      bd = s;
      best = v;
    }
  }
  return best;
}

function overlaps(a, b, m) {
  for (let i = 0; i < 3; i++) {
    if (a.min[i] - m > b.max[i] || b.min[i] - m > a.max[i]) return false;
  }
  return true;
}

export function voidNeighbors(id, margin = 0.05) {
  const self = voidById(id);
  return VOIDS.filter((v) => v.id !== id && overlaps(self, v, margin));
}

const g = (n) => n.toFixed(5);
const v3 = (a) => `vec3(${g(a[0])}, ${g(a[1])}, ${g(a[2])})`;

const BOX_GLSL = 'float sdVBox(vec3 p, vec3 c, vec3 h){ vec3 q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }\n';

function voidFn(v, name) {
  const c = [(v.min[0] + v.max[0]) / 2, (v.min[1] + v.max[1]) / 2, (v.min[2] + v.max[2]) / 2];
  const h = [(v.max[0] - v.min[0]) / 2, (v.max[1] - v.min[1]) / 2, (v.max[2] - v.min[2]) / 2];
  let s = `float ${name}(vec3 p){ float d = sdVBox(p, ${v3(c)}, ${v3(h)});`;
  for (const pl of v.planes || []) s += ` d = max(d, dot(p, ${v3(pl)}) + ${g(pl[3])});`;
  return `${s} return d; }\n`;
}

export function voidGLSL() {
  let s = BOX_GLSL;
  VOIDS.forEach((v, i) => {
    s += voidFn(v, `sdVoid${i}`);
  });
  s += `float sdVoids(vec3 p){ float d = 1e9; ${VOIDS.map((v, i) => `d = min(d, sdVoid${i}(p));`).join(' ')} return d; }\n`;
  ZONES.forEach((zone, zi) => {
    const list = VOIDS.map((v, i) => (v.zone === zone ? `d = min(d, sdVoid${i}(p));` : '')).join(' ');
    s += `float sdZone${zi}(vec3 p){ float d = 1e9; ${list} return d; }\n`;
  });
  return s;
}

export function voidIndex(id) {
  const i = VOIDS.findIndex((o) => o.id === id);
  if (i < 0) throw new Error(`unknown void ${id}`);
  return i;
}

export function voidCutGLSL() {
  let s = `uniform int uCutSelf;\n${BOX_GLSL}`;
  VOIDS.forEach((v, i) => {
    s += voidFn(v, `sdCut${i}`);
  });
  s += `float sdVoidCut(vec3 p){ float d = 1e9; ${VOIDS.map((v, i) => `if (uCutSelf != ${i}) d = min(d, sdCut${i}(p));`).join(' ')} return d; }\n`;
  return s;
}
