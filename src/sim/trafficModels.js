import { BufferGeometry, Float32BufferAttribute } from 'three';

const PAINT = { c: [1, 1, 1], m: [1, 0.36, 0.2] };
const ROOF = { c: [0.6, 0.6, 0.6], m: [1, 0.5, 0.15] };
const GLASS = { c: [0.03, 0.035, 0.04], m: [0, 0.08, 0] };
const TRIM = { c: [0.02, 0.02, 0.022], m: [0, 0.7, 0] };
const TYRE = { c: [0.013, 0.013, 0.014], m: [0, 0.9, 0] };
const HUB = { c: [0.42, 0.43, 0.45], m: [0, 0.35, 0.8] };
const PLATE = { c: [0.5, 0.5, 0.45], m: [0, 0.6, 0] };
const UNIT = { c: [0.09, 0.09, 0.1], m: [0, 0.6, 0.2] };
const COS_CREASE = Math.cos((42 * Math.PI) / 180);
const ARCH = [1, 0.866, 0.5, 0, -0.5, -0.866, -1];
const KIND = [0, 1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1, 0, 7];

export const ATLAS = {
  w: 1024,
  h: 512,
  band: [0, 0, 1024, 120],
  door: [4, 128, 124, 328],
  front: [136, 128, 648, 216],
  rear: [136, 224, 264, 312],
  taxi: [280, 224, 536, 312],
  blank: [556, 236, 572, 252],
};

function lerpKeys(keys, x) {
  if (x >= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x >= keys[i][0]) {
      const a = keys[i - 1];
      const b = keys[i];
      return b[1] + ((x - b[0]) / (a[0] - b[0])) * (a[1] - b[1]);
    }
  }
  return keys[keys.length - 1][1];
}

function apart(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 1e-6;
}

function face(out, points, look) {
  const pts = [];
  for (const p of points) {
    if (pts.length === 0 || apart(p, pts[pts.length - 1])) pts.push(p);
  }
  if (pts.length > 1 && !apart(pts[0], pts[pts.length - 1])) pts.pop();
  if (pts.length < 3) return;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-9) return;
  out.push({ p: pts, n: [nx / len, ny / len, nz / len], area: len / 2, look });
}

function volume(faces) {
  let v = 0;
  for (const f of faces) {
    for (let i = 1; i + 1 < f.p.length; i++) {
      const a = f.p[0];
      const b = f.p[i];
      const c = f.p[i + 1];
      v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
  }
  return v;
}

function box(out, cx, cy, cz, sx, sy, sz, look, open = '') {
  const x0 = cx - sx / 2;
  const x1 = cx + sx / 2;
  const y0 = cy - sy / 2;
  const y1 = cy + sy / 2;
  const z0 = cz - sz / 2;
  const z1 = cz + sz / 2;
  if (open !== 'front') face(out, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], look);
  if (open !== 'rear') face(out, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], look);
  face(out, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], look);
  face(out, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], look);
  face(out, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], look);
  face(out, [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], look);
}

function cylinder(out, cx, cy, cz, r, hw, seg, sideLook, capLook) {
  const z0 = cz - hw;
  const z1 = cz + hw;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
    const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
    face(out, [[p0[0], p0[1], z0], [p1[0], p1[1], z0], [p1[0], p1[1], z1], [p0[0], p0[1], z1]], sideLook);
    face(out, [[cx, cy, z1], [p0[0], p0[1], z1], [p1[0], p1[1], z1]], capLook);
    face(out, [[cx, cy, z0], [p1[0], p1[1], z0], [p0[0], p0[1], z0]], capLook);
  }
}

function wheel(out, x, z, r, w, side) {
  cylinder(out, x, r, z, r, w / 2, 14, TYRE, TYRE);
  cylinder(out, x, r, z + side * (w / 2 - 0.004), r * 0.62, 0.016, 10, HUB, HUB);
}

function ring(P, x, arch, edge) {
  const yb = lerpKeys(P.under, x);
  const belt = lerpKeys(P.belt, x);
  const top = lerpKeys(P.top, x);
  const wb = lerpKeys(P.wb, x);
  let lip = Math.max(P.wheelR, yb + 0.08);
  let zin = wb;
  let tuck = 0.08;
  if (arch !== null) {
    const dx = x - arch;
    lip = P.wheelR + (edge ? 0 : Math.sqrt(Math.max(0, P.archR * P.archR - dx * dx)));
    zin = wb - P.recess;
    tuck = 0.05;
  }
  const up = P.upper(x, top, wb);
  const side = [[yb, zin - tuck], [yb + 0.05, zin], [lip, zin], [lip, wb], [belt, wb], up[0], up[1]];
  const pts = side.map((q) => [x, q[0], q[1]]);
  pts.push([x, top + P.crown, 0]);
  for (let i = side.length - 1; i >= 0; i--) pts.push([x, side[i][0], -side[i][1]]);
  return { x, pts };
}

function stations(P) {
  const set = new Set();
  const add = (x) => set.add(Math.round(x * 10000) / 10000);
  for (const keys of [P.top, P.belt, P.under, P.wb]) for (const k of keys) add(k[0]);
  for (const x of P.marks) add(x);
  for (const ax of P.axles) for (const f of ARCH) add(ax + f * P.archR);
  const xs = [...set].sort((a, b) => b - a);
  const rings = [];
  for (const x of xs) {
    let arch = null;
    let edge = 0;
    for (const ax of P.axles) {
      const d = x - ax;
      if (Math.abs(Math.abs(d) - P.archR) < 2e-4) {
        arch = ax;
        edge = d > 0 ? 1 : -1;
      } else if (Math.abs(d) < P.archR) {
        arch = ax;
      }
    }
    if (arch === null) rings.push(ring(P, x, null, false));
    else if (edge === 1) rings.push(ring(P, x, null, false), ring(P, x, arch, true));
    else if (edge === -1) rings.push(ring(P, x, arch, true), ring(P, x, null, false));
    else rings.push(ring(P, x, arch, false));
  }
  return rings;
}

function loft(out, rings, lookAt, capLook) {
  const faces = [];
  const n = rings[0].pts.length;
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i].pts;
    const b = rings[i + 1].pts;
    const xm = (rings[i].x + rings[i + 1].x) / 2;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      face(faces, [a[j], a[k], b[k], b[j]], lookAt(KIND[j], xm));
    }
  }
  const cap = (pts, flip) => {
    const c = [0, 0, 0];
    for (const p of pts) {
      c[0] += p[0] / pts.length;
      c[1] += p[1] / pts.length;
      c[2] += p[2] / pts.length;
    }
    for (let j = 0; j < pts.length; j++) {
      const k = (j + 1) % pts.length;
      face(faces, flip ? [c, pts[k], pts[j]] : [c, pts[j], pts[k]], capLook);
    }
  };
  cap(rings[0].pts, true);
  cap(rings[rings.length - 1].pts, false);
  if (volume(faces) < 0) {
    for (const f of faces) {
      f.p.reverse();
      f.n = [-f.n[0], -f.n[1], -f.n[2]];
    }
  }
  for (const f of faces) {
    f.hull = true;
    out.push(f);
  }
}

function finish(faces) {
  const at = new Map();
  const key = (p) => `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)},${Math.round(p[2] * 2000)}`;
  faces.forEach((f, fi) => {
    f.keys = f.p.map(key);
    for (const k of f.keys) {
      let list = at.get(k);
      if (!list) {
        list = [];
        at.set(k, list);
      }
      list.push(fi);
    }
  });
  const pos = [];
  const nrm = [];
  const col = [];
  const mat = [];
  for (const f of faces) {
    const normals = f.keys.map((k) => {
      let x = 0;
      let y = 0;
      let z = 0;
      for (const gi of at.get(k)) {
        const g = faces[gi];
        if (g.look !== f.look) continue;
        if (g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] < COS_CREASE) continue;
        x += g.n[0] * g.area;
        y += g.n[1] * g.area;
        z += g.n[2] * g.area;
      }
      const len = Math.hypot(x, y, z) || 1;
      return [x / len, y / len, z / len];
    });
    for (let i = 1; i + 1 < f.p.length; i++) {
      for (const j of [0, i, i + 1]) {
        pos.push(f.p[j][0], f.p[j][1], f.p[j][2]);
        nrm.push(normals[j][0], normals[j][1], normals[j][2]);
        col.push(f.look.c[0], f.look.c[1], f.look.c[2]);
        mat.push(f.look.m[0], f.look.m[1], f.look.m[2], f.hull ? 1 : 0);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('aMat', new Float32BufferAttribute(mat, 4));
  g.computeBoundingSphere();
  return g;
}

function carSpec(o) {
  const P = {
    half: 2.2,
    under: [[2.2, 0.34], [1.9, 0.22], [-1.85, 0.22], [-2.2, 0.36]],
    wheelR: 0.32,
    wheelW: 0.22,
    archR: 0.4,
    recess: 0.26,
    crown: 0.02,
    ...o,
  };
  P.upper = (x, top) => {
    const wt = lerpKeys(P.wt, x);
    return [[top - 0.04, wt], [top, wt - 0.1]];
  };
  P.marks = [P.xWB, P.xRF, P.xRR, P.xRWB, ...P.pillars.flat(), ...P.wt.map((k) => k[0])];
  return P;
}

const SEDAN = carSpec({
  top: [[2.2, 0.66], [2.06, 0.74], [0.95, 0.9], [0.3, 1.39], [-0.35, 1.43], [-1.05, 1.38], [-1.7, 0.98], [-2.08, 0.94], [-2.2, 0.84]],
  belt: [[2.2, 0.6], [2.06, 0.68], [0.95, 0.86], [-1.7, 0.92], [-2.08, 0.88], [-2.2, 0.78]],
  wb: [[2.2, 0.74], [2.06, 0.84], [1.5, 0.9], [-1.4, 0.9], [-2.06, 0.85], [-2.2, 0.75]],
  wt: [[2.2, 0.64], [2.06, 0.75], [0.95, 0.8], [0.3, 0.7], [-1.05, 0.69], [-1.7, 0.79], [-2.08, 0.77], [-2.2, 0.66]],
  xWB: 0.95,
  xRF: 0.3,
  xRR: -1.05,
  xRWB: -1.7,
  pillars: [[-0.34, -0.42]],
  axles: [1.33, -1.3],
});

const HATCH = carSpec({
  top: [[2.2, 0.68], [2.06, 0.77], [1.05, 0.92], [0.42, 1.39], [-0.4, 1.43], [-1.5, 1.39], [-2.02, 1.0], [-2.2, 0.88]],
  belt: [[2.2, 0.62], [2.06, 0.71], [1.05, 0.88], [-2.02, 0.95], [-2.2, 0.82]],
  wb: [[2.2, 0.75], [2.06, 0.85], [1.5, 0.9], [-1.6, 0.9], [-2.06, 0.87], [-2.2, 0.78]],
  wt: [[2.2, 0.65], [2.06, 0.76], [1.05, 0.8], [0.42, 0.7], [-1.5, 0.7], [-2.02, 0.8], [-2.2, 0.68]],
  xWB: 1.05,
  xRF: 0.42,
  xRR: -1.5,
  xRWB: -2.02,
  pillars: [[-0.22, -0.3], [-1.12, -1.2]],
  axles: [1.36, -1.32],
});

function buildCar(P) {
  const faces = [];
  const inPillar = (x) => P.pillars.some((q) => x < q[0] && x > q[1]);
  const look = (kind, xm) => {
    if (kind <= 2 || kind === 7) return TRIM;
    if (kind === 4 && xm < P.xWB && xm > P.xRR && !inPillar(xm)) return GLASS;
    if (kind === 6 && ((xm < P.xWB && xm > P.xRF) || (xm < P.xRR && xm > P.xRWB))) return GLASS;
    return PAINT;
  };
  loft(faces, stations(P), look, PAINT);
  const h = P.half;
  const wbAt = (x) => lerpKeys(P.wb, x);
  const topAt = (x) => lerpKeys(P.top, x);
  for (const ax of P.axles) {
    for (const side of [1, -1]) wheel(faces, ax, side * (wbAt(ax) - 0.02 - P.wheelW / 2), P.wheelR, P.wheelW, side);
  }
  box(faces, h + 0.01, 0.47, 0, 0.02, 0.13, 1.0, TRIM, 'rear');
  box(faces, h + 0.014, 0.45, 0, 0.02, 0.1, 0.4, PLATE);
  box(faces, -h - 0.01, 0.46, 0, 0.02, 0.1, 1.25, TRIM, 'front');
  box(faces, -h - 0.014, 0.6, 0, 0.02, 0.1, 0.4, PLATE);
  const mx = P.xWB - 0.1;
  const my = lerpKeys(P.belt, mx) + 0.06;
  for (const side of [1, -1]) box(faces, mx, my, side * (wbAt(mx) + 0.07), 0.09, 0.08, 0.16, PAINT);
  const tailY = topAt(-h) - 0.13;
  const cx = P.xRR - 0.1;
  return {
    geometry: finish(faces),
    lamps: {
      head: [h + 0.02, topAt(h) - 0.12, 0.49, 0.04, 0.1, 0.24],
      tail: [-h - 0.02, tailY, 0.51, 0.04, 0.11, 0.22],
      indF: [h + 0.03, topAt(h) - 0.12, 0.675, 0.06, 0.1, 0.1],
      indR: [-h - 0.03, tailY, 0.68, 0.06, 0.11, 0.1],
      side: [h - 0.34, 0.62, wbAt(h - 0.34) + 0.012, 0.14, 0.07, 0.024],
      mirror: [mx + 0.04, my + 0.03, wbAt(mx) + 0.085, 0.04, 0.05, 0.145],
      chmsl: [cx, topAt(cx) + 0.036, 0, 0.05, 0.035, 0.46],
    },
  };
}

const BUS = {
  half: 5.25,
  top: [[5.25, 2.78], [5.1, 2.86], [-5.1, 2.86], [-5.25, 2.8]],
  belt: [[5.25, 1.22], [-5.25, 1.22]],
  under: [[5.25, 0.42], [4.9, 0.32], [-4.6, 0.32], [-5.25, 0.5]],
  wb: [[5.25, 1.17], [5.08, 1.25], [-5.1, 1.25], [-5.25, 1.19]],
  winTop: 2.42,
  wheelR: 0.48,
  archR: 0.58,
  recess: 0.58,
  crown: 0.03,
  axles: [3.15, -2.9],
  marks: [4.9, -4.95],
};
BUS.upper = (x, top, wb) => [[BUS.winTop, wb - 0.015], [top, wb - 0.16]];

function buildBus() {
  const P = BUS;
  const faces = [];
  const look = (kind, xm) => {
    if (kind <= 2 || kind === 7) return TRIM;
    if (kind === 4 && xm < 4.9 && xm > -4.95) return GLASS;
    if (kind === 6) return ROOF;
    return PAINT;
  };
  loft(faces, stations(P), look, PAINT);
  const h = P.half;
  for (const side of [1, -1]) {
    wheel(faces, P.axles[0], side * 1.07, P.wheelR, 0.3, side);
    wheel(faces, P.axles[1], side * 0.96, P.wheelR, 0.52, side);
    box(faces, h + 0.07, 2.12, side * 1.34, 0.06, 0.34, 0.16, TRIM);
    box(faces, h + 0.035, 2.33, side * 1.27, 0.07, 0.04, 0.2, TRIM);
  }
  box(faces, h + 0.0125, 1.74, 0, 0.025, 1.28, 2.1, GLASS, 'rear');
  box(faces, h + 0.0125, 2.58, 0, 0.025, 0.36, 1.9, TRIM, 'rear');
  box(faces, h + 0.03, 0.58, 0, 0.06, 0.26, 2.3, TRIM, 'rear');
  box(faces, -h - 0.0125, 1.92, 0, 0.025, 0.78, 1.9, GLASS, 'front');
  box(faces, -h - 0.0125, 0.98, 0, 0.025, 0.5, 1.6, TRIM, 'front');
  box(faces, -h - 0.03, 0.6, 0, 0.06, 0.24, 2.3, TRIM, 'front');
  box(faces, -h - 0.02, 2.55, 0, 0.03, 0.36, 0.7, TRIM);
  box(faces, -0.8, 3.0, 0, 2.6, 0.2, 1.5, UNIT);
  box(faces, 2.6, 2.94, 0, 0.9, 0.1, 0.9, UNIT);
  return {
    geometry: finish(faces),
    lamps: {
      head: [h + 0.045, 0.84, 0.9, 0.08, 0.14, 0.34],
      tail: [-h - 0.045, 1.02, 1.0, 0.08, 0.2, 0.11],
      indF: [h + 0.045, 0.84, 1.12, 0.08, 0.12, 0.08],
      indR: [-h - 0.045, 1.28, 1.0, 0.08, 0.12, 0.14],
      side: [h - 0.6, 1.1, 1.265, 0.14, 0.08, 0.03],
      mirror: [h + 0.11, 2.12, 1.34, 0.02, 0.2, 0.1],
      chmsl: [-h - 0.035, 2.74, 0, 0.03, 0.05, 0.6],
    },
  };
}

function uvOf(rect, inset = 1.5) {
  return [(rect[0] + inset) / ATLAS.w, 1 - (rect[3] - inset) / ATLAS.h, (rect[2] - inset) / ATLAS.w, 1 - (rect[1] + inset) / ATLAS.h];
}

function panels(list) {
  const pos = [];
  const uv = [];
  for (const q of list) {
    const r = uvOf(q.rect);
    const corners = [[q.bl, r[0], r[1]], [q.br, r[2], r[1]], [q.tr, r[2], r[3]], [q.tl, r[0], r[3]]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(corners[i][0][0], corners[i][0][1], corners[i][0][2]);
      uv.push(corners[i][1], corners[i][2]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

function buildBusGlow() {
  const h = BUS.half;
  const zs = 1.25 + 0.014;
  const zd = 1.25 + 0.024;
  const xa = -4.9;
  const xb = 4.85;
  const y0 = 1.27;
  const y1 = 2.38;
  const list = [
    { rect: ATLAS.band, bl: [xa, y0, zs], br: [xb, y0, zs], tr: [xb, y1, zs], tl: [xa, y1, zs] },
    { rect: ATLAS.band, bl: [xb, y0, -zs], br: [xa, y0, -zs], tr: [xa, y1, -zs], tl: [xb, y1, -zs] },
    { rect: ATLAS.front, bl: [h + 0.03, 2.44, 0.86], br: [h + 0.03, 2.44, -0.86], tr: [h + 0.03, 2.72, -0.86], tl: [h + 0.03, 2.72, 0.86] },
    { rect: ATLAS.rear, bl: [-h - 0.04, 2.41, -0.24], br: [-h - 0.04, 2.41, 0.24], tr: [-h - 0.04, 2.69, 0.24], tl: [-h - 0.04, 2.69, -0.24] },
  ];
  for (const d of [[3.84, 4.84], [-0.7, 0.5]]) {
    list.push({ rect: ATLAS.door, bl: [d[0], 0.46, zd], br: [d[1], 0.46, zd], tr: [d[1], 2.38, zd], tl: [d[0], 2.38, zd] });
  }
  return panels(list);
}

function buildSign() {
  const x0 = -0.14;
  const x1 = 0.02;
  const y0 = 1.43;
  const y1 = 1.59;
  const z = 0.22;
  return panels([
    { rect: ATLAS.taxi, bl: [x1, y0, z], br: [x1, y0, -z], tr: [x1, y1, -z], tl: [x1, y1, z] },
    { rect: ATLAS.taxi, bl: [x0, y0, -z], br: [x0, y0, z], tr: [x0, y1, z], tl: [x0, y1, -z] },
    { rect: ATLAS.blank, bl: [x0, y1, z], br: [x1, y1, z], tr: [x1, y1, -z], tl: [x0, y1, -z] },
    { rect: ATLAS.blank, bl: [x0, y0, z], br: [x1, y0, z], tr: [x1, y1, z], tl: [x0, y1, z] },
    { rect: ATLAS.blank, bl: [x1, y0, -z], br: [x0, y0, -z], tr: [x0, y1, -z], tl: [x1, y1, -z] },
  ]);
}

export function buildModels() {
  return {
    bodies: [buildCar(SEDAN), buildCar(HATCH), buildBus()],
    busGlow: buildBusGlow(),
    sign: buildSign(),
  };
}

function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

export function drawAtlas(g, tone, rng) {
  g.fillStyle = '#000000';
  g.fillRect(0, 0, ATLAS.w, ATLAS.h);

  const band = ATLAS.band;
  const bw = band[2] - band[0];
  const bh = band[3] - band[1];
  const panes = 7;
  const pw = bw / panes;
  for (let i = 0; i < panes; i++) {
    const x = band[0] + i * pw + 7;
    const w = pw - 14;
    const y = band[1] + 5;
    const h = bh - 10;
    const fill = g.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, tone(0.34));
    fill.addColorStop(0.45, tone(0.2));
    fill.addColorStop(1, tone(0.1));
    g.fillStyle = fill;
    rounded(g, x, y, w, h, 7);
    g.fillStyle = tone(1);
    g.fillRect(x + 6, y + 7, w - 12, 5);
    g.fillStyle = tone(0.42);
    g.fillRect(x + w * 0.5 - 1.5, y + 12, 3, h - 12);
    for (const f of [0.08, 0.56]) {
      const sx = x + w * f;
      g.fillStyle = tone(0.035);
      rounded(g, sx, y + h - 40, 34, 44, 6);
      if (rng.chance(0.5)) {
        g.fillStyle = tone(0.015);
        g.beginPath();
        g.arc(sx + 17, y + h - 56, 10, 0, Math.PI * 2);
        g.fill();
        rounded(g, sx + 3, y + h - 48, 28, 30, 9);
      }
    }
    if (rng.chance(0.3)) {
      const px = x + w * rng.range(0.36, 0.46);
      g.fillStyle = tone(0.015);
      g.beginPath();
      g.arc(px, y + 34, 10, 0, Math.PI * 2);
      g.fill();
      rounded(g, px - 13, y + 43, 26, h - 43, 9);
    }
  }

  const door = ATLAS.door;
  const dw = door[2] - door[0];
  const dh = door[3] - door[1];
  g.fillStyle = '#050505';
  g.fillRect(door[0], door[1], dw, dh);
  for (const leaf of [0, 1]) {
    const x = door[0] + 5 + leaf * (dw / 2 - 1);
    const w = dw / 2 - 9;
    const fill = g.createLinearGradient(0, door[1], 0, door[3]);
    fill.addColorStop(0, tone(0.3));
    fill.addColorStop(0.5, tone(0.17));
    fill.addColorStop(1, tone(0.07));
    g.fillStyle = fill;
    rounded(g, x, door[1] + 8, w, dh - 44, 5);
    g.fillStyle = tone(0.5);
    g.fillRect(x + (leaf === 0 ? w - 6 : 3), door[1] + 60, 3, 70);
  }
  g.fillStyle = tone(1);
  g.fillRect(door[0] + 10, door[1] + 12, dw - 20, 4);

  const led = (rect, text, size) => {
    const w = rect[2] - rect[0];
    const h = rect[3] - rect[1];
    g.fillStyle = '#060402';
    g.fillRect(rect[0], rect[1], w, h);
    g.save();
    g.beginPath();
    g.rect(rect[0], rect[1], w, h);
    g.clip();
    g.font = `700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgb(255, 168, 46)';
    g.fillText(text, rect[0] + w / 2, rect[1] + h / 2 + 3);
    g.fillStyle = 'rgba(0, 0, 0, 0.4)';
    for (let x = rect[0]; x < rect[2]; x += 4) g.fillRect(x, rect[1], 1, h);
    for (let y = rect[1]; y < rect[3]; y += 4) g.fillRect(rect[0], y, w, 1);
    g.restore();
  };
  led(ATLAS.front, '24  RIVERSIDE', 62);
  led(ATLAS.rear, '24', 70);

  const taxi = ATLAS.taxi;
  g.fillStyle = 'rgb(255, 204, 92)';
  g.fillRect(taxi[0], taxi[1], taxi[2] - taxi[0], taxi[3] - taxi[1]);
  g.fillRect(ATLAS.blank[0] - 6, ATLAS.blank[1] - 6, 28, 28);
  g.font = '800 70px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#1c1306';
  g.fillText('TAXI', (taxi[0] + taxi[2]) / 2, (taxi[1] + taxi[3]) / 2 + 4);
}
