import { Color, ShapeUtils, Vector2 } from 'three';

const tones = new Map();

export function tone(c) {
  if (c && c.isColor) return c;
  let v = tones.get(c);
  if (!v) {
    v = new Color(c);
    tones.set(c, v);
  }
  return v;
}

export function triN(b, p0, p1, p2, n0, n1, n2, color) {
  const ux = p1[0] - p0[0];
  const uy = p1[1] - p0[1];
  const uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0];
  const vy = p2[1] - p0[1];
  const vz = p2[2] - p0[2];
  const gx = uy * vz - uz * vy;
  const gy = uz * vx - ux * vz;
  const gz = ux * vy - uy * vx;
  if (gx * gx + gy * gy + gz * gz < 1e-14) return;
  const sx = n0[0] + n1[0] + n2[0];
  const sy = n0[1] + n1[1] + n2[1];
  const sz = n0[2] + n1[2] + n2[2];
  const flip = gx * sx + gy * sy + gz * sz < 0;
  const col = tone(color);
  const P = flip ? [p0, p2, p1] : [p0, p1, p2];
  const N = flip ? [n0, n2, n1] : [n0, n1, n2];
  for (let i = 0; i < 3; i++) {
    b.pos.push(P[i][0], P[i][1], P[i][2]);
    b.nrm.push(N[i][0], N[i][1], N[i][2]);
    b.uv.push(0, 0);
    b.col.push(col.r, col.g, col.b);
  }
}

export function quadN(b, p0, p1, p2, p3, n0, n1, n2, n3, color) {
  triN(b, p0, p1, p2, n0, n1, n2, color);
  triN(b, p0, p2, p3, n0, n2, n3, color);
}

function blend(own, other) {
  if (own[0] * other[0] + own[1] * other[1] < 0.8) return own;
  const z = own[0] + other[0];
  const y = own[1] + other[1];
  const len = Math.hypot(z, y) || 1;
  return [z / len, y / len];
}

export function profile(points, inward = false) {
  const n = points.length;
  const k = inward ? -1 : 1;
  const seg = [];
  for (let i = 0; i < n - 1; i++) {
    const dz = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    const len = Math.hypot(dz, dy) || 1;
    seg.push([(dy / len) * k, (-dz / len) * k]);
  }
  const mirror = (s) => [-s[0], s[1]];
  const start = [];
  const end = [];
  for (let i = 0; i < n - 1; i++) {
    start.push(blend(seg[i], i > 0 ? seg[i - 1] : mirror(seg[i])));
    end.push(blend(seg[i], i < n - 2 ? seg[i + 1] : mirror(seg[i])));
  }
  return { pts: points, seg, start, end, count: n - 1 };
}

export function ring(b, prof, k0, k1, x0, x1, color, sides = [1, -1]) {
  const at = (x, z, y) => (typeof x === 'function' ? x(z, y) : x);
  for (const s of sides) {
    for (let k = k0; k <= k1; k++) {
      const a = prof.pts[k];
      const c = prof.pts[k + 1];
      const col = typeof color === 'function' ? color(k, s) : color;
      if (col === null || col === undefined) continue;
      const na = [0, prof.start[k][1], s * prof.start[k][0]];
      const nc = [0, prof.end[k][1], s * prof.end[k][0]];
      quadN(
        b,
        [at(x0, s * a[0], a[1]), a[1], s * a[0]],
        [at(x1, s * a[0], a[1]), a[1], s * a[0]],
        [at(x1, s * c[0], c[1]), c[1], s * c[0]],
        [at(x0, s * c[0], c[1]), c[1], s * c[0]],
        na, na, nc, nc, col,
      );
    }
  }
}

export function halfOutline(points, zMin = 0) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[i + 1];
    if (p[0] >= zMin) out.push([p[0], p[1]]);
    if (q && (p[0] - zMin) * (q[0] - zMin) < 0) {
      const t = (zMin - p[0]) / (q[0] - p[0]);
      out.push([zMin, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

export function crownOutline(points, zMax, yMin) {
  const out = [[0, yMin], [zMax, yMin]];
  let i = points.length - 1;
  while (i > 0 && points[i - 1][0] < zMax) i--;
  const p = points[i - 1];
  const q = points[i];
  const t = (zMax - p[0]) / (q[0] - p[0]);
  out.push([zMax, p[1] + (q[1] - p[1]) * t]);
  for (let j = i; j < points.length; j++) out.push([points[j][0], points[j][1]]);
  return out;
}

export function capPoly(b, poly, x, nx, color, sides = [1, -1]) {
  const contour = poly.map((p) => new Vector2(p[0], p[1]));
  const faces = ShapeUtils.triangulateShape(contour, []);
  const col = tone(color);
  for (const s of sides) {
    for (const f of faces) {
      const A = poly[f[0]];
      const B = poly[f[1]];
      const C = poly[f[2]];
      b.tri([x, A[1], s * A[0]], [x, B[1], s * B[0]], [x, C[1], s * C[0]], col, [nx, 0, 0]);
    }
  }
}

export function plate(b, x0, x1, y0, y1, z, nz, color) {
  b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], { color: tone(color), normal: [0, 0, nz] });
}

export function wallX(b, x, nx, y0, y1, z0, z1, color) {
  b.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], { color: tone(color), normal: [nx, 0, 0] });
}

export function deck(b, y, ny, x0, x1, z0, z1, color) {
  b.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], { color: tone(color), normal: [0, ny, 0] });
}
