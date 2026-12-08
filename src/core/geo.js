import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  Quaternion,
  ShapeUtils,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UNIT_BOX = new BoxGeometry(1, 1, 1).toNonIndexed();
const cache = new Map();
const WHITE = new Color(1, 1, 1);
const _m = new Matrix4();
const _n = new Matrix3();
const _v = new Vector3();
const _p = new Vector3();
const _s = new Vector3();
const _q = new Quaternion();
const _e = new Euler();
const _c = new Color();

function cached(key, make) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    cache.set(key, g);
  }
  return g;
}

function colorOf(c) {
  if (c === undefined || c === null) return WHITE;
  return c.isColor ? c : _c.set(c);
}

function sized(v, what) {
  if (!Number.isFinite(v) || v === 0) throw new Error(`geo: ${what} must be a finite number other than 0 (got ${v})`);
  return Math.abs(v);
}

export class Builder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.col = [];
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  add(geometry, matrix = null, color = null) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const U = g.attributes.uv;
    const C = g.attributes.color;
    const c = colorOf(color);
    const cr = c.r;
    const cg = c.g;
    const cb = c.b;
    if (matrix) _n.getNormalMatrix(matrix);
    const mirrored = !!matrix && matrix.determinant() < 0;
    for (let k = 0; k < P.count; k++) {
      const i = mirrored && k % 3 > 0 ? k + 3 - 2 * (k % 3) : k;
      _v.fromBufferAttribute(P, i);
      if (matrix) _v.applyMatrix4(matrix);
      this.pos.push(_v.x, _v.y, _v.z);
      if (N) {
        _v.fromBufferAttribute(N, i);
        if (matrix) _v.applyMatrix3(_n).normalize();
        this.nrm.push(_v.x, _v.y, _v.z);
      } else {
        this.nrm.push(0, 1, 0);
      }
      if (U) this.uv.push(U.getX(i), U.getY(i));
      else this.uv.push(0, 0);
      if (C) this.col.push(C.getX(i) * cr, C.getY(i) * cg, C.getZ(i) * cb);
      else this.col.push(cr, cg, cb);
    }
    return this;
  }

  matrix(x, y, z, sx, sy, sz, o) {
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
  }

  box(x, y, z, sx, sy, sz, o = {}) {
    return this.add(UNIT_BOX, this.matrix(x, y, z, sized(sx, 'box size x'), sized(sy, 'box size y'), sized(sz, 'box size z'), o), o.color);
  }

  boxMinMax(min, max, o = {}) {
    return this.box((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2, max[0] - min[0], max[1] - min[1], max[2] - min[2], o);
  }

  cyl(x, y, z, r, h, o = {}) {
    const seg = o.seg || 12;
    const top = o.r2 === undefined ? r : o.r2;
    if (!Number.isFinite(r) || !Number.isFinite(top) || (r === 0 && top === 0)) throw new Error(`geo: cyl radius must be finite and radius or r2 above 0 (got ${r}, ${top})`);
    const height = sized(h, 'cyl height');
    const r1 = Math.abs(r);
    const r2 = Math.abs(top);
    const cone = r1 === 0;
    const base = cone ? r2 : r1;
    const g = cone
      ? cached(`cone|${seg}|${o.open ? 1 : 0}`, () => new CylinderGeometry(1, 0, 1, seg, 1, !!o.open))
      : cached(`cyl|${r2 / r1}|${seg}|${o.open ? 1 : 0}`, () => new CylinderGeometry(r2 / r1, 1, 1, seg, 1, !!o.open));
    const rot = { rx: o.rx || 0, ry: o.ry || 0, rz: o.rz || 0 };
    if (o.axis === 'x') rot.rz -= Math.PI / 2;
    if (o.axis === 'z') rot.rx += Math.PI / 2;
    return this.add(g, this.matrix(x, y, z, base, height, base, rot), o.color);
  }

  sphere(x, y, z, r, o = {}) {
    const seg = o.seg || 10;
    const g = cached(`sph|${seg}`, () => new SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.7))));
    const radius = sized(r, 'sphere radius');
    return this.add(g, this.matrix(x, y, z, radius, o.sy === undefined ? radius : sized(o.sy, 'sphere sy'), radius, o), o.color);
  }

  tri(a, b, c, color, want) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    let pts = [a, b, c];
    if (want && nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      pts = [a, c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const col = colorOf(color);
    for (const p of pts) {
      this.pos.push(p[0], p[1], p[2]);
      this.nrm.push(nx, ny, nz);
      this.uv.push(p[3] === undefined ? p[0] : p[3], p[4] === undefined ? p[2] : p[4]);
      this.col.push(col.r, col.g, col.b);
    }
    return this;
  }

  quad(a, b, c, d, o = {}) {
    const col = o.color;
    const ua = [a[0], a[1], a[2], 0, 0];
    const ub = [b[0], b[1], b[2], 1, 0];
    const uc = [c[0], c[1], c[2], 1, 1];
    const ud = [d[0], d[1], d[2], 0, 1];
    this.tri(ua, ub, uc, col, o.normal);
    this.tri(ua, uc, ud, col, o.normal);
    return this;
  }

  flat(pts, y, o = {}) {
    const contour = pts.map((p) => new Vector2(p[0], p[1]));
    const holes = (o.holes || []).map((h) => h.map((p) => new Vector2(p[0], p[1])));
    if (ShapeUtils.isClockWise(contour)) contour.reverse();
    for (const h of holes) if (!ShapeUtils.isClockWise(h)) h.reverse();
    const all = contour.concat(...holes);
    const faces = ShapeUtils.triangulateShape(contour, holes);
    const want = o.down ? [0, -1, 0] : [0, 1, 0];
    for (const f of faces) {
      const a = all[f[0]];
      const b = all[f[1]];
      const c = all[f[2]];
      this.tri([a.x, y, a.y], [b.x, y, b.y], [c.x, y, c.y], o.color, want);
    }
    return this;
  }

  prism(pts, ya, yb, o = {}) {
    sized(yb - ya, 'prism height');
    const y0 = Math.min(ya, yb);
    const y1 = Math.max(ya, yb);
    if (o.top !== false) this.flat(pts, y1, { color: o.color, holes: o.holes });
    if (o.bottom) this.flat(pts, y0, { color: o.color, holes: o.holes, down: true });
    const rings = [pts, ...(o.holes || [])];
    rings.forEach((ring, ri) => {
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      const flip = (area > 0 ? 1 : -1) * (ri === 0 ? 1 : -1);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const want = [dz * flip, 0, -dx * flip];
        this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], { color: o.sideColor || o.color, normal: want });
      }
    });
    return this;
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export function merge(geometries) {
  return mergeGeometries(geometries, false);
}

export function rectXZ(x0, z0, x1, z1) {
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}
