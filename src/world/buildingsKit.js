import { Color } from 'three';
import { DOORS, LEVEL, VESTIBULE } from '../config.js';

export const BASE = 0.1;
export const GROUND = LEVEL.street;
export const FLOOR = 0.175;
export const PORTAL_TOP = GROUND + 2.3;
export const VEST_TOP = GROUND + VESTIBULE.height;

export const STYLE = { plain: 0, brick: 1, tile: 2, panel: 3, slat: 4, rib: 5, gravel: 6, membrane: 7, glass: 8, metal: 9, wood: 10, roofTile: 11 };

export function shade(color, k) {
  return new Color(color).multiplyScalar(k);
}

export function makeFrame(ox, oz, nx, nz, w = 0) {
  return { ox, oz, nx, nz, tx: nz, tz: -nx, w };
}

export function framesOf(x0, z0, x1, z1) {
  return {
    s: makeFrame(x0, z1, 0, 1, x1 - x0),
    e: makeFrame(x1, z1, 1, 0, z1 - z0),
    n: makeFrame(x1, z0, 0, -1, x1 - x0),
    w: makeFrame(x0, z0, -1, 0, z1 - z0),
  };
}

function stamp(b, from, u, v) {
  const uv = b.uv;
  for (let i = from * 2; i < uv.length; i += 2) {
    uv[i] = u;
    uv[i + 1] = v;
  }
}

function crop(r, aspect, shift = 0) {
  const k = Math.min(1, aspect / r.aspect);
  const span = r.u1 - r.u0;
  const c = (r.u0 + r.u1) / 2 + shift * span * (1 - k) * 0.5;
  return { u0: c - (span * k) / 2, u1: c + (span * k) / 2, v0: r.v0, v1: r.v1 };
}

export function createKit(ctx, art) {
  const { Builder } = ctx.geo;
  const kelvin = ctx.palette.kelvin;
  const lit = new Builder();
  const glow = new Builder();
  const emit = new Builder();
  const paint = new Builder();
  const pool = new Builder();
  const DARK = 0x242426;

  const X = (f, s, d) => f.ox + f.tx * s + f.nx * d;
  const Z = (f, s, d) => f.oz + f.tz * s + f.nz * d;
  const P = (f, q) => [X(f, q[0], q[2]), q[1], Z(f, q[0], q[2])];
  const dirOf = (f, n) => [f.tx * n[0] + f.nx * n[2], n[1], f.tz * n[0] + f.nz * n[2]];

  function box(x0, y0, z0, x1, y1, z1, color, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.boxMinMax([x0, y0, z0], [x1, y1, z1], { color });
    stamp(lit, from, style, p);
  }

  function fbox(f, s0, s1, y0, y1, d0, d1, color, style = 0, p = 0) {
    box(X(f, s0, d0), y0, Z(f, s0, d0), X(f, s1, d1), y1, Z(f, s1, d1), color, style, p);
  }

  function cyl(x, y, z, r, h, color, o = {}, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.cyl(x, y, z, r, h, { color, ...o });
    stamp(lit, from, style, p);
  }

  function sphere(x, y, z, r, color, o = {}, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.sphere(x, y, z, r, { color, ...o });
    stamp(lit, from, style, p);
  }

  function ebox(x0, y0, z0, x1, y1, z1, color, mode = 0, phase = 0) {
    const from = emit.vertexCount;
    emit.boxMinMax([x0, y0, z0], [x1, y1, z1], { color });
    stamp(emit, from, phase, mode);
  }

  function febox(f, s0, s1, y0, y1, d0, d1, color, mode = 0, phase = 0) {
    ebox(X(f, s0, d0), y0, Z(f, s0, d0), X(f, s1, d1), y1, Z(f, s1, d1), color, mode, phase);
  }

  function esphere(x, y, z, r, color, mode = 0, phase = 0, sy) {
    const from = emit.vertexCount;
    emit.sphere(x, y, z, r, { color, seg: 8, sy });
    stamp(emit, from, phase, mode);
  }

  function fquad(f, a, b, c, d, n, color, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.quad(P(f, a), P(f, b), P(f, c), P(f, d), { color, normal: dirOf(f, n) });
    stamp(lit, from, style, p);
  }

  function ftri(f, a, b, c, n, color, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.tri(P(f, a), P(f, b), P(f, c), color, dirOf(f, n));
    stamp(lit, from, style, p);
  }

  function frect(f, s0, s1, y0, y1, d, color, style = 0, p = 0) {
    fquad(f, [s0, y0, d], [s1, y0, d], [s1, y1, d], [s0, y1, d], [0, 0, 1], color, style, p);
  }

  function tquad(B, f, s0, s1, y0, y1, d, r, color) {
    const n = [f.nx, 0, f.nz];
    const a = [X(f, s0, d), y0, Z(f, s0, d), r.u0, r.v0];
    const b = [X(f, s1, d), y0, Z(f, s1, d), r.u1, r.v0];
    const c = [X(f, s1, d), y1, Z(f, s1, d), r.u1, r.v1];
    const e = [X(f, s0, d), y1, Z(f, s0, d), r.u0, r.v1];
    B.tri(a, b, c, color, n);
    B.tri(a, c, e, color, n);
  }

  const fglow = (f, s0, s1, y0, y1, d, r, color) => tquad(glow, f, s0, s1, y0, y1, d, r, color);
  const fpaint = (f, s0, s1, y0, y1, d, r, color) => tquad(paint, f, s0, s1, y0, y1, d, r, color);

  function hquad(B, f, s0, s1, d0, d1, y, r, color, down = false) {
    const n = [0, down ? -1 : 1, 0];
    const a = [X(f, s0, d0), y, Z(f, s0, d0), r.u0, r.v1];
    const b = [X(f, s1, d0), y, Z(f, s1, d0), r.u1, r.v1];
    const c = [X(f, s1, d1), y, Z(f, s1, d1), r.u1, r.v0];
    const e = [X(f, s0, d1), y, Z(f, s0, d1), r.u0, r.v0];
    B.tri(a, b, c, color, n);
    B.tri(a, c, e, color, n);
  }

  const fpool = (f, s0, s1, d0, d1, r, color) => hquad(pool, f, s0, s1, d0, d1, GROUND + 0.015, r, color);

  function rbox(x, y, z, sx, sy, sz, color, rot = {}, style = 0, p = 0) {
    const from = lit.vertexCount;
    lit.box(x, y, z, sx, sy, sz, { color, ...rot });
    stamp(lit, from, style, p);
  }

  function pyramid(x0, z0, x1, z1, y, apex, color, style = 0, p = 0) {
    const from = lit.vertexCount;
    const c = [(x0 + x1) / 2, apex, (z0 + z1) / 2];
    lit.tri([x0, y, z1], [x1, y, z1], c, color, [0, 0.5, 1]);
    lit.tri([x1, y, z1], [x1, y, z0], c, color, [1, 0.5, 0]);
    lit.tri([x1, y, z0], [x0, y, z0], c, color, [0, 0.5, -1]);
    lit.tri([x0, y, z0], [x0, y, z1], c, color, [-1, 0.5, 0]);
    stamp(lit, from, style, p);
  }

  function top(x0, z0, x1, z1, y, color, style = STYLE.gravel, p = 0) {
    const from = lit.vertexCount;
    lit.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], { color, normal: [0, 1, 0] });
    stamp(lit, from, style, p);
  }

  function holesOn(f, y0 = BASE) {
    const out = [];
    if (y0 > 1) return out;
    for (const d of DOORS) {
      if (Math.abs(d.nx - f.nx) > 0.01 || Math.abs(d.nz - f.nz) > 0.01) continue;
      if (Math.abs((d.x - f.ox) * f.nx + (d.z - f.oz) * f.nz) > 0.01) continue;
      const s = (d.x - f.ox) * f.tx + (d.z - f.oz) * f.tz;
      const a = Math.max(0, s - d.width / 2);
      const b = Math.min(f.w, s + d.width / 2);
      if (b - a > 0.01) out.push({ s, s0: a, s1: b, y1: PORTAL_TOP, door: d });
    }
    return out.sort((p, q) => p.s0 - q.s0);
  }

  function wall(f, s0, s1, y0, y1, color, style = 0, p = 0, holes = []) {
    let s = s0;
    for (const h of holes) {
      if (h.s1 <= s0 || h.s0 >= s1) continue;
      if (h.s0 > s + 1e-4) frect(f, s, h.s0, y0, y1, 0, color, style, p);
      if (h.y1 < y1) frect(f, h.s0, h.s1, h.y1, y1, 0, color, style, p);
      s = h.s1;
    }
    if (s < s1 - 1e-4) frect(f, s, s1, y0, y1, 0, color, style, p);
  }

  function block(x0, z0, x1, z1, y0, y1, o = {}) {
    const blk = { x0, z0, x1, z1, y0, y1, ...framesOf(x0, z0, x1, z1) };
    for (const k of o.sides || 'nsew') {
      const f = blk[k];
      wall(f, 0, f.w, y0, y1, o.color, o.style, o.p, holesOn(f, y0));
    }
    if (o.top !== false) top(x0, z0, x1, z1, y1, o.roof || o.color, o.roofStyle === undefined ? STYLE.gravel : o.roofStyle, o.roofP || 0);
    return blk;
  }

  function parapet(blk, h, o = {}) {
    const t = o.t || 0.2;
    const y = blk.y1;
    for (const k of o.sides || 'nsew') {
      const f = blk[k];
      fbox(f, 0, f.w, y, y + h - 0.06, -t, 0, o.color, o.style, o.p);
      fbox(f, -0.03, f.w + 0.03, y + h - 0.06, y + h, -t - 0.04, 0.05, o.coping || o.color);
    }
  }

  function railing(f, s0, s1, y, h, d, color = DARK) {
    fbox(f, s0, s1, y + h - 0.04, y + h, d - 0.02, d + 0.02, color, STYLE.metal);
    fbox(f, s0, s1, y + h * 0.5 - 0.015, y + h * 0.5 + 0.015, d - 0.012, d + 0.012, color, STYLE.metal);
    const n = Math.max(1, Math.round((s1 - s0) / 1.1));
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      fbox(f, s - 0.02, s + 0.02, y, y + h, d - 0.02, d + 0.02, color, STYLE.metal);
    }
  }

  function pipe(f, s, y0, y1, color = 0x3a3c3e) {
    const d = 0.09;
    cyl(X(f, s, d), (y0 + y1) / 2, Z(f, s, d), 0.05, y1 - y0, color, { seg: 6 }, STYLE.metal);
    for (let y = y0 + 0.6; y < y1; y += 2.4) fbox(f, s - 0.08, s + 0.08, y, y + 0.05, 0, 0.15, color, STYLE.metal);
  }

  function acWall(f, s, y) {
    fbox(f, s - 0.4, s + 0.4, y, y + 0.55, 0.05, 0.37, 0x8f918c, STYLE.metal);
    cyl(X(f, s - 0.1, 0.375), y + 0.28, Z(f, s - 0.1, 0.375), 0.2, 0.02, 0x1c1d1f, { seg: 10, axis: f.nx !== 0 ? 'x' : 'z' });
    fbox(f, s - 0.34, s - 0.3, y - 0.06, y, 0, 0.36, DARK, STYLE.metal);
    fbox(f, s + 0.3, s + 0.34, y - 0.06, y, 0, 0.36, DARK, STYLE.metal);
  }

  function windowAt(f, a, b, y0, y1, o) {
    const r = o.rng;
    const fc = o.frame;
    if (r.chance(o.lit === undefined ? 0.3 : o.lit)) {
      const kind = r.next();
      const k = kind < 0.25 ? 2350 : kind < 0.8 ? 2800 : 3200;
      const i = kind < 0.25 ? r.range(0.14, 0.22) : kind < 0.8 ? r.range(0.28, 0.5) : r.range(0.55, 0.8);
      fglow(f, a, b, y0, y1, 0.02, r.pick(art.windows), kelvin(k, i * (o.gain || 1)));
    } else {
      frect(f, a, b, y0, y1, 0.02, o.glass || 0x121820, STYLE.glass);
    }
    const t = o.t || 0.06;
    fbox(f, a - t, b + t, y1, y1 + t, 0, 0.07, fc);
    fbox(f, a - t, a, y0, y1, 0, 0.07, fc);
    fbox(f, b, b + t, y0, y1, 0, 0.07, fc);
    fbox(f, a - t - 0.05, b + t + 0.05, y0 - 0.08, y0, 0, 0.13, o.sillColor || fc);
    const bars = o.bars === undefined ? 1 : o.bars;
    for (let i = 1; i <= bars; i++) {
      const s = a + ((b - a) * i) / (bars + 1);
      fbox(f, s - 0.02, s + 0.02, y0, y1, 0.02, 0.06, fc);
    }
    if (o.cross) fbox(f, a, b, y0 + (y1 - y0) * 0.6 - 0.02, y0 + (y1 - y0) * 0.6 + 0.02, 0.02, 0.06, fc);
    if (o.hood) fbox(f, a - t - 0.06, b + t + 0.06, y1 + t, y1 + t + 0.07, 0, 0.16, o.hood);
    if (o.ac && r.chance(o.ac)) acWall(f, (a + b) / 2 + 0.05, y0 - 0.78);
    else if (o.box && r.chance(o.box)) {
      fbox(f, a - 0.04, b + 0.04, y0 - 0.3, y0 - 0.09, 0.02, 0.26, 0x4a3426);
      for (let i = 0; i < 4; i++) sphere(X(f, a + ((b - a) * (i + 0.5)) / 4, 0.15), y0 - 0.04, Z(f, a + ((b - a) * (i + 0.5)) / 4, 0.15), 0.13, r.pick([0x3a4a22, 0x4a5a26, 0x33401e]), { seg: 6 });
    }
    if (o.rail) railing(f, a - 0.12, b + 0.12, y0 - 0.08, 0.62, 0.2);
  }

  function windows(f, s0, s1, y, floors, fh, o) {
    const w = o.w || 1.0;
    const h = o.h || 1.35;
    const cols = o.cols || Math.max(1, Math.floor((s1 - s0) / (w + 0.75)));
    const pitch = (s1 - s0) / cols;
    const sill = o.sill === undefined ? 0.85 : o.sill;
    for (let i = 0; i < floors; i++) {
      const y0 = y + i * fh + sill;
      if (o.minY !== undefined && y0 < o.minY) continue;
      for (let j = 0; j < cols; j++) {
        if (o.skip && o.skip(i, j)) continue;
        const c = s0 + pitch * (j + 0.5);
        windowAt(f, c - w / 2, c + w / 2, y0, y0 + h, o);
      }
    }
  }

  function sign(f, sc, yc, r, cap, color, o = {}) {
    let h = cap / r.cap;
    let w = h * r.aspect;
    if (o.maxW && w > o.maxW) {
      h *= o.maxW / w;
      w = o.maxW;
    }
    (o.paint ? fpaint : fglow)(f, sc - w / 2, sc + w / 2, yc - h / 2, yc + h / 2, o.d === undefined ? 0.13 : o.d, r, color);
    return { w, h };
  }

  function awning(f, s0, s1, ya, depth, c1, c2) {
    const ye = Math.max(GROUND + 2.76, ya - 0.34 * depth);
    const n = Math.max(1, Math.round((s1 - s0) / 0.45));
    const up = [0, 1, 0.35];
    const down = [0, -1, -0.35];
    for (let i = 0; i < n; i++) {
      const a = s0 + ((s1 - s0) * i) / n;
      const b = s0 + ((s1 - s0) * (i + 1)) / n;
      const c = i % 2 ? c2 : c1;
      fquad(f, [a, ya, 0.02], [b, ya, 0.02], [b, ye, depth], [a, ye, depth], up, c);
      fquad(f, [a, ya - 0.02, 0.02], [b, ya - 0.02, 0.02], [b, ye - 0.02, depth], [a, ye - 0.02, depth], down, shade(c, 0.45));
      fquad(f, [a, ye - 0.15, depth], [b, ye - 0.15, depth], [b, ye, depth], [a, ye, depth], [0, 0, 1], c);
      fquad(f, [a, ye - 0.15, depth - 0.01], [b, ye - 0.15, depth - 0.01], [b, ye, depth - 0.01], [a, ye, depth - 0.01], [0, 0, -1], shade(c, 0.45));
    }
    for (const [s, ns] of [[s0, -1], [s1, 1]]) {
      ftri(f, [s, ya, 0.02], [s, ye, depth], [s, ye, 0.02], [ns, 0, 0], c1);
      ftri(f, [s, ya, 0.02], [s, ye, depth], [s, ye, 0.02], [-ns, 0, 0], shade(c1, 0.45));
    }
    fbox(f, s0 - 0.02, s1 + 0.02, ye - 0.03, ye + 0.01, depth - 0.03, depth + 0.01, DARK, STYLE.metal);
  }

  function armLamp(f, s, y, reach, color, drop = 0.24) {
    fbox(f, s - 0.025, s + 0.025, y + drop, y + drop + 0.05, 0, reach + 0.03, DARK, STYLE.metal);
    fbox(f, s - 0.02, s + 0.02, y + 0.12, y + drop + 0.02, reach - 0.02, reach + 0.02, DARK, STYLE.metal);
    cyl(X(f, s, reach), y + 0.09, Z(f, s, reach), 0.19, 0.12, DARK, { seg: 10, r2: 0.05 }, STYLE.metal);
    cyl(X(f, s, reach), y + 0.035, Z(f, s, reach), 0.11, 0.03, 0x1a1a1a, { seg: 8 });
    const from = emit.vertexCount;
    emit.cyl(X(f, s, reach), y + 0.01, Z(f, s, reach), 0.09, 0.03, { color, seg: 8 });
    stamp(emit, from, 0, 0);
  }

  function shop(f, s0, s1, o) {
    const gh = o.gh;
    const fc = o.frame;
    const doors = holesOn(f).filter((h) => h.s1 > s0 && h.s0 < s1);
    const fakes = (o.fake || []).map((s) => ({ s, s0: s - 0.5, s1: s + 0.5, fake: true }));
    const stops = [...doors, ...fakes].sort((p, q) => p.s0 - q.s0);
    const y0 = 0.66;
    const y1 = o.head || 2.62;
    const pier = o.pier === undefined ? fc : o.pier;
    fbox(f, s0, s0 + 0.2, BASE, gh, 0, 0.08, pier, o.pierStyle || 0);
    fbox(f, s1 - 0.2, s1, BASE, gh, 0, 0.08, pier, o.pierStyle || 0);
    const segs = [];
    let a = s0 + 0.34;
    for (const h of stops) {
      const gap = h.fake ? 0.16 : 0.28;
      if (h.s0 - gap - a > 0.5) segs.push([a, h.s0 - gap]);
      a = h.s1 + gap;
    }
    if (s1 - 0.34 - a > 0.5) segs.push([a, s1 - 0.34]);
    for (const h of fakes) {
      const leaf = o.doorColor || shade(fc, 0.85);
      fbox(f, h.s0 - 0.08, h.s1 + 0.08, BASE, 2.3, 0, 0.07, fc);
      fbox(f, h.s0, h.s1, GROUND, 2.2, 0.07, 0.1, leaf);
      fglow(f, h.s0 + 0.16, h.s1 - 0.16, 1.02, 2.04, 0.104, art.windows[3], o.doorGlow || kelvin(2350, 0.45));
      fbox(f, h.s1 - 0.15, h.s1 - 0.11, 0.98, 1.3, 0.1, 0.15, 0x8a7a3a, STYLE.metal);
      if (o.step) fbox(f, h.s0 - 0.12, h.s1 + 0.12, BASE, GROUND + 0.13, 0, 0.34, o.step === true ? 0x6c6a64 : o.step);
    }
    segs.forEach(([p, q], index) => {
      if (o.room) {
        fbox(f, p - 0.07, q + 0.07, BASE, y0 - 0.07, 0, 0.06, o.riser || fc, o.riserStyle || 0, o.riserP || 0);
        const parts = (q - p) / (y1 - y0) > o.room.aspect * 1.3 ? 2 : 1;
        for (let i = 0; i < parts; i++) {
          const pa = p + ((q - p) * i) / parts;
          const pb = p + ((q - p) * (i + 1)) / parts;
          const shift = parts === 2 ? (i ? 0.9 : -0.9) : index ? 0.8 : -0.5;
          fglow(f, pa, pb, y0, y1, 0.02, crop(o.room, (pb - pa) / (y1 - y0), shift), o.glow);
        }
        const panes = Math.max(1, Math.round((q - p) / (o.pane || 1.3)));
        for (let i = 1; i < panes; i++) {
          const s = p + ((q - p) * i) / panes;
          fbox(f, s - 0.022, s + 0.022, y0, y1, 0.02, 0.07, fc);
        }
        if (o.transom !== false) fbox(f, p, q, 2.16, 2.2, 0.02, 0.07, fc);
        if (o.spill) fpool(f, p - 0.7, q + 0.7, 0.03, 0.03 + (o.spillDepth || 2.7), art.spill, o.spill);
      } else {
        fbox(f, p, q, GROUND, y1, 0, 0.05, o.shutter || 0x6e7072, STYLE.slat);
        fbox(f, p, q, GROUND, GROUND + 0.09, 0.05, 0.08, shade(o.shutter || 0x6e7072, 0.7), STYLE.metal);
        fbox(f, (p + q) / 2 - 0.05, (p + q) / 2 + 0.05, GROUND + 0.12, GROUND + 0.2, 0.05, 0.09, 0x8a7a3a, STYLE.metal);
        fbox(f, p - 0.05, q + 0.05, y1, y1 + 0.24, 0, 0.17, shade(o.shutter || 0x6e7072, 0.6), STYLE.metal);
      }
      fbox(f, p - 0.07, q + 0.07, y1, y1 + 0.07, 0, 0.09, fc);
      if (o.room) fbox(f, p - 0.07, q + 0.07, y0 - 0.07, y0, 0, 0.09, fc);
      fbox(f, p - 0.07, p, o.room ? y0 : GROUND, y1, 0, 0.09, fc);
      fbox(f, q, q + 0.07, o.room ? y0 : GROUND, y1, 0, 0.09, fc);
    });
    for (const h of doors) {
      fbox(f, h.s0 - 0.14, h.s0, BASE, PORTAL_TOP + 0.14, 0, 0.1, o.doorFrame || fc);
      fbox(f, h.s1, h.s1 + 0.14, BASE, PORTAL_TOP + 0.14, 0, 0.1, o.doorFrame || fc);
      fbox(f, h.s0 - 0.14, h.s1 + 0.14, PORTAL_TOP, PORTAL_TOP + 0.14, 0, 0.1, o.doorFrame || fc);
      if (o.doorLamp !== false) febox(f, h.s - 0.16, h.s + 0.16, PORTAL_TOP + 0.2, PORTAL_TOP + 0.27, 0.1, 0.2, o.doorLamp || kelvin(2600, 6));
      if (o.doorSign) sign(f, h.s, PORTAL_TOP + 0.42, o.doorSign.r, o.doorSign.cap || 0.16, o.doorSign.color, { d: 0.03, maxW: 1.5 });
    }
    const fy1 = gh - 0.14;
    const fy0 = fy1 - (o.fasciaH || 0.62);
    if (o.fascia !== null) fbox(f, s0 + 0.1, s1 - 0.1, fy0, fy1, 0, 0.12, o.fascia === undefined ? DARK : o.fascia, o.fasciaStyle || 0);
    if (o.sign) sign(f, o.sign.at === undefined ? (s0 + s1) / 2 : o.sign.at, (fy0 + fy1) / 2, o.sign.r, o.sign.cap || 0.34, o.sign.color, { maxW: s1 - s0 - 0.5, paint: o.sign.paint });
    if (o.signLamps) {
      const n = Math.max(2, Math.round((s1 - s0) / 1.4));
      for (let i = 0; i < n; i++) {
        const s = s0 + ((s1 - s0) * (i + 0.5)) / n;
        fbox(f, s - 0.015, s + 0.015, fy1 + 0.02, fy1 + 0.06, 0, 0.34, DARK, STYLE.metal);
        febox(f, s - 0.07, s + 0.07, fy1 - 0.03, fy1 + 0.02, 0.28, 0.4, o.signLamps);
      }
    }
    fbox(f, s0, s1, gh - 0.12, gh, 0, 0.11, o.cornice || fc);
    if (o.awning) awning(f, s0 + 0.24, s1 - 0.24, fy0 - 0.03, o.awning.depth || 1.1, o.awning.c1, o.awning.c2 || o.awning.c1);
    return { fy0, fy1, doors, segs };
  }

  function blade(f, s, y0, y1, d0, d1, back, t = 0.12) {
    fbox(f, s - t / 2, s + t / 2, y0, y1, d0, d1, back);
    fbox(f, s - 0.02, s + 0.02, y1 - 0.12, y1 - 0.08, 0, d0, DARK, STYLE.metal);
    fbox(f, s - 0.02, s + 0.02, y0 + 0.08, y0 + 0.12, 0, d0, DARK, STYLE.metal);
    const right = makeFrame(X(f, s + t / 2 + 0.006, d1), Z(f, s + t / 2 + 0.006, d1), f.tx, f.tz, d1 - d0);
    const left = makeFrame(X(f, s - t / 2 - 0.006, d0), Z(f, s - t / 2 - 0.006, d0), -f.tx, -f.tz, d1 - d0);
    return [left, right];
  }

  function stack(f, sc, y0, y1, letters, color, d = 0, paintIt = false) {
    const pitch = (y1 - y0) / letters.length;
    const h = pitch * 0.94;
    letters.forEach((r, i) => {
      const yc = y1 - pitch * (i + 0.5);
      const w = h * r.aspect;
      (paintIt ? fpaint : fglow)(f, sc - w / 2, sc + w / 2, yc - h / 2, yc + h / 2, d, r, color);
    });
  }

  function tank(x, z, y, r, h, color = 0x6c6258, style = STYLE.wood) {
    const leg = 0.55;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(x + dx * r * 0.62 - 0.05, y, z + dz * r * 0.62 - 0.05, x + dx * r * 0.62 + 0.05, y + leg, z + dz * r * 0.62 + 0.05, DARK, STYLE.metal);
    box(x - r * 0.8, y + leg, z - r * 0.8, x + r * 0.8, y + leg + 0.08, z + r * 0.8, DARK, STYLE.metal);
    cyl(x, y + leg + 0.08 + h / 2, z, r, h, color, { seg: 14 }, style);
    for (const k of [0.2, 0.75]) cyl(x, y + leg + 0.08 + h * k, z, r + 0.015, 0.05, DARK, { seg: 14, open: true }, STYLE.metal);
    cyl(x, y + leg + 0.08 + h + 0.16, z, r + 0.05, 0.32, shade(color, 0.7), { seg: 14, r2: 0.02 }, STYLE.metal);
    cyl(x + r + 0.06, y + (leg + h) / 2, z, 0.04, leg + h, 0x3a3c3e, { seg: 6 }, STYLE.metal);
  }

  function acRoof(x, z, y, w = 1.0, d = 0.8, h = 0.7, color = 0x8f918c) {
    box(x - w / 2, y + 0.08, z - d / 2, x + w / 2, y + h, z + d / 2, color, STYLE.metal);
    box(x - w / 2 + 0.05, y, z - d / 2 + 0.05, x - w / 2 + 0.15, y + 0.08, z + d / 2 - 0.05, DARK);
    box(x + w / 2 - 0.15, y, z - d / 2 + 0.05, x + w / 2 - 0.05, y + 0.08, z + d / 2 - 0.05, DARK);
    cyl(x, y + h + 0.012, z, Math.min(w, d) * 0.36, 0.024, 0x1c1d1f, { seg: 12 });
    cyl(x, y + h + 0.03, z, 0.06, 0.03, 0x6a6c6e, { seg: 6 }, STYLE.metal);
  }

  function vent(x, z, y, h = 0.7, r = 0.09) {
    cyl(x, y + h / 2, z, r, h, 0x7c7e80, { seg: 8 }, STYLE.metal);
    cyl(x, y + h + 0.06, z, r * 1.9, 0.12, 0x5c5e60, { seg: 8, r2: r * 0.6 }, STYLE.metal);
  }

  function skylight(x0, z0, x1, z1, y, color) {
    box(x0, y, z0, x1, y + 0.22, z1, 0x5a5c5e, STYLE.metal);
    hquad(glow, makeFrame(x0 + 0.08, z0 + 0.08, 0, 1, 0), 0, x1 - x0 - 0.16, 0, z1 - z0 - 0.16, y + 0.23, art.white, color);
    const along = x1 - x0 >= z1 - z0;
    const n = Math.max(1, Math.round((along ? x1 - x0 : z1 - z0) / 0.7));
    for (let i = 1; i < n; i++) {
      if (along) {
        const x = x0 + ((x1 - x0) * i) / n;
        box(x - 0.02, y + 0.22, z0, x + 0.02, y + 0.26, z1, 0x3c3e40, STYLE.metal);
      } else {
        const z = z0 + ((z1 - z0) * i) / n;
        box(x0, y + 0.22, z - 0.02, x1, y + 0.26, z + 0.02, 0x3c3e40, STYLE.metal);
      }
    }
  }

  function poster(f, sc, y0, w, r, color, lamp = true) {
    const h = w / r.aspect;
    fbox(f, sc - w / 2 - 0.07, sc + w / 2 + 0.07, y0 - 0.07, y0 + h + 0.07, 0, 0.07, 0x2a2420, STYLE.metal);
    fglow(f, sc - w / 2, sc + w / 2, y0, y0 + h, 0.082, r, color);
    if (lamp) {
      fbox(f, sc - w / 2, sc + w / 2, y0 + h + 0.1, y0 + h + 0.15, 0, 0.2, DARK, STYLE.metal);
      febox(f, sc - w * 0.42, sc + w * 0.42, y0 + h + 0.08, y0 + h + 0.1, 0.12, 0.19, kelvin(2700, 5));
    }
  }

  function vendor(f, s, color) {
    fbox(f, s - 0.5, s + 0.5, BASE, GROUND + 1.86, 0.02, 0.44, 0x5c1c16, STYLE.metal);
    fglow(f, s - 0.45, s + 0.45, GROUND + 0.12, GROUND + 1.8, 0.452, art.vending, color);
    fpool(f, s - 1.2, s + 1.2, 0.46, 2.2, art.spill, shade(color, 0.12));
  }

  function aboard(x, z, alongX, color) {
    const lean = 0.2;
    if (alongX) {
      rbox(x, GROUND + 0.43, z - 0.1, 0.56, 0.86, 0.03, color, { rx: lean });
      rbox(x, GROUND + 0.43, z + 0.1, 0.56, 0.86, 0.03, color, { rx: -lean });
    } else {
      rbox(x - 0.1, GROUND + 0.43, z, 0.03, 0.86, 0.56, color, { rz: -lean });
      rbox(x + 0.1, GROUND + 0.43, z, 0.03, 0.86, 0.56, color, { rz: lean });
    }
  }

  function antenna(x, z, y, h) {
    cyl(x, y + h / 2, z, 0.035, h, 0x55585c, { seg: 5 }, STYLE.metal);
    for (let i = 0; i < 4; i++) {
      const yy = y + h - 0.15 - i * 0.28;
      const w = 0.55 - i * 0.07;
      box(x - w, yy, z - 0.012, x + w, yy + 0.024, z + 0.012, 0x6a6d70, STYLE.metal);
    }
    box(x - 0.012, y + h - 1.05, z, x + 0.012, y + h - 1.03, z + 0.7, 0x6a6d70, STYLE.metal);
  }

  function dish(x, z, y, ry) {
    cyl(x, y + 0.3, z, 0.03, 0.6, 0x55585c, { seg: 5 }, STYLE.metal);
    const from = lit.vertexCount;
    lit.cyl(x, y + 0.72, z, 0.42, 0.1, { color: 0x9a9c98, seg: 12, r2: 0.12, rx: 1.0, ry });
    stamp(lit, from, STYLE.metal, 0);
  }

  function bulkhead(x0, z0, x1, z1, y, h, color, style, doorSide = 's') {
    const blk = block(x0, z0, x1, z1, y, y + h, { color, style, roof: 0x4a4c4e, roofStyle: STYLE.membrane });
    box(x0 - 0.06, y + h, z0 - 0.06, x1 + 0.06, y + h + 0.07, z1 + 0.06, shade(color, 0.8));
    const f = blk[doorSide];
    fbox(f, f.w / 2 - 0.42, f.w / 2 + 0.42, y, y + Math.min(1.95, h - 0.2), 0, 0.03, 0x3c3a36, STYLE.metal);
    febox(f, f.w / 2 - 0.1, f.w / 2 + 0.1, y + Math.min(2.1, h - 0.14), y + Math.min(2.16, h - 0.08), 0.02, 0.14, kelvin(2400, 5));
    return blk;
  }

  function billboard(f, s0, s1, y0, y1, d, r, color, base, ground) {
    fbox(f, s0, s1, y0, y1, d - 0.14, d, 0x2c2c2e, STYLE.metal);
    fglow(f, s0 + 0.08, s1 - 0.08, y0 + 0.08, y1 - 0.08, d + 0.012, art.white, ground);
    const fit = Math.min((s1 - s0 - 0.3) / r.aspect, y1 - y0 - 0.2);
    fglow(f, (s0 + s1) / 2 - (fit * r.aspect) / 2, (s0 + s1) / 2 + (fit * r.aspect) / 2, (y0 + y1) / 2 - fit / 2, (y0 + y1) / 2 + fit / 2, d + 0.024, r, color);
    const n = Math.max(2, Math.round((s1 - s0) / 1.6));
    for (let i = 0; i <= n; i++) {
      const s = s0 + 0.2 + ((s1 - s0 - 0.4) * i) / n;
      fbox(f, s - 0.045, s + 0.045, base, y1 - 0.1, d - 0.24, d - 0.14, DARK, STYLE.metal);
      fbox(f, s - 0.03, s + 0.03, base, base + 0.06, d - 1.1, d - 0.14, DARK, STYLE.metal);
      fquad(f, [s - 0.03, base, d - 1.1], [s + 0.03, base, d - 1.1], [s + 0.03, y0 + 0.3, d - 0.2], [s - 0.03, y0 + 0.3, d - 0.2], [0, 0.6, -1], DARK, STYLE.metal);
      fquad(f, [s - 0.03, base, d - 1.1], [s + 0.03, base, d - 1.1], [s + 0.03, y0 + 0.3, d - 0.2], [s - 0.03, y0 + 0.3, d - 0.2], [0, -0.6, 1], DARK, STYLE.metal);
    }
    fbox(f, s0, s1, y0 - 0.04, y0 + 0.02, d, d + 0.42, DARK, STYLE.metal);
    const lamps = Math.max(2, Math.round((s1 - s0) / 1.2));
    for (let i = 0; i < lamps; i++) {
      const s = s0 + ((s1 - s0) * (i + 0.5)) / lamps;
      febox(f, s - 0.12, s + 0.12, y0 + 0.02, y0 + 0.07, d + 0.26, d + 0.4, kelvin(2700, 7));
    }
  }

  function strings(a, b, n, sag, color, mode = 0) {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = a[0] + (b[0] - a[0]) * u;
      const y = a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u);
      const z = a[2] + (b[2] - a[2]) * u;
      ebox(x - 0.045, y - 0.09, z - 0.045, x + 0.045, y, z + 0.045, color, mode, i * 0.37);
    }
  }

  function post(x, z, y0, y1, r = 0.03, color = DARK) {
    cyl(x, (y0 + y1) / 2, z, r, y1 - y0, color, { seg: 5 }, STYLE.metal);
  }

  function planter(x, z, y, w, d, h, r, pot = 0x5c5148, leaves = [0x3a4a22, 0x4a5626, 0x2f3c1e]) {
    box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, pot);
    const n = Math.max(2, Math.round(Math.max(w, d) / 0.28));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      const px = x + (w > d ? u * w * 0.9 : r.range(-0.15, 0.15) * w);
      const pz = z + (w > d ? r.range(-0.15, 0.15) * d : u * d * 0.9);
      sphere(px, y + h + r.range(0.04, 0.16), pz, r.range(0.13, 0.17), r.pick(leaves), { seg: 6 });
    }
  }

  function laundry(a, b, y, r) {
    post(a[0], a[1], y, y + 1.7);
    post(b[0], b[1], y, y + 1.7);
    const along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.55));
    for (let i = 0; i < n; i++) {
      if (r.chance(0.25)) continue;
      const u = (i + 0.5) / n;
      const x = a[0] + (b[0] - a[0]) * u;
      const z = a[1] + (b[1] - a[1]) * u;
      const w = r.range(0.16, 0.24);
      const h = r.range(0.45, 0.8);
      const c = r.pick([0x8c8478, 0x6a5a52, 0x4a5a66, 0x8a6a4a, 0x7a3a34, 0x9a9488]);
      if (along) box(x - w, y + 1.62 - h, z - 0.012, x + w, y + 1.62, z + 0.012, c);
      else box(x - 0.012, y + 1.62 - h, z - w, x + 0.012, y + 1.62, z + w, c);
    }
    if (along) box(a[0], y + 1.62, a[1] - 0.008, b[0], y + 1.635, a[1] + 0.008, 0x8a8c8e);
    else box(a[0] - 0.008, y + 1.62, a[1], a[0] + 0.008, y + 1.635, b[1], 0x8a8c8e);
  }

  function fireEscape(f, s0, s1, levels, depth = 0.75) {
    levels.forEach((y, i) => {
      fbox(f, s0, s1, y - 0.05, y, 0, depth, 0x2e2e30, STYLE.metal);
      railing(f, s0, s1, y, 0.95, depth - 0.02, 0x2e2e30);
      fbox(f, s0 - 0.02, s0 + 0.02, y + 0.91, y + 0.95, 0, depth, 0x2e2e30, STYLE.metal);
      fbox(f, s1 - 0.02, s1 + 0.02, y + 0.91, y + 0.95, 0, depth, 0x2e2e30, STYLE.metal);
      if (i === 0) return;
      const yb = levels[i - 1];
      const steps = 8;
      const flip = i % 2 === 0;
      for (let k = 0; k < steps; k++) {
        const u = (k + 0.5) / steps;
        const s = flip ? s1 - 0.5 - (s1 - s0 - 1.0) * u : s0 + 0.5 + (s1 - s0 - 1.0) * u;
        const ys = yb + (y - yb) * u;
        fbox(f, s - 0.14, s + 0.14, ys - 0.02, ys + 0.02, 0.08, depth * 0.55, 0x2e2e30, STYLE.metal);
      }
    });
  }

  function gableRoof(f, depth, y, ridge, color, wallColor, wallStyle = 0, wallP = 0, oh = 0.18) {
    const w = f.w;
    const slope = (ridge - y) / (w / 2);
    const ye = y - slope * oh;
    const p = Math.abs(f.tx) > 0.5 ? 0 : 1;
    const dark = shade(color, 0.4);
    fquad(f, [-oh, ye, oh], [w / 2, ridge, oh], [w / 2, ridge, -depth - oh], [-oh, ye, -depth - oh], [-slope, 1, 0], color, STYLE.roofTile, p);
    fquad(f, [w + oh, ye, oh], [w / 2, ridge, oh], [w / 2, ridge, -depth - oh], [w + oh, ye, -depth - oh], [slope, 1, 0], color, STYLE.roofTile, p);
    fquad(f, [-oh, ye - 0.05, oh], [w / 2, ridge - 0.05, oh], [w / 2, ridge - 0.05, -depth - oh], [-oh, ye - 0.05, -depth - oh], [slope, -1, 0], dark);
    fquad(f, [w + oh, ye - 0.05, oh], [w / 2, ridge - 0.05, oh], [w / 2, ridge - 0.05, -depth - oh], [w + oh, ye - 0.05, -depth - oh], [-slope, -1, 0], dark);
    ftri(f, [0, y, 0], [w, y, 0], [w / 2, ridge - 0.04, 0], [0, 0, 1], wallColor, wallStyle, wallP);
    ftri(f, [0, y, -depth], [w, y, -depth], [w / 2, ridge - 0.04, -depth], [0, 0, -1], wallColor, wallStyle, wallP);
    fbox(f, w / 2 - 0.07, w / 2 + 0.07, ridge - 0.03, ridge + 0.05, -depth - oh, oh, shade(color, 0.75));
  }

  function shedRoof(f, depth, y, high, color, wallColor, wallStyle = 0, wallP = 0, style = STYLE.rib) {
    const w = f.w;
    const oh = 0.15;
    const slope = (high - y) / depth;
    fquad(f, [-oh, high + slope * oh, oh], [w + oh, high + slope * oh, oh], [w + oh, y - slope * oh, -depth - oh], [-oh, y - slope * oh, -depth - oh], [0, 1, -slope], color, style, Math.abs(f.tx) > 0.5 ? 0 : 1);
    fquad(f, [-oh, high + slope * oh - 0.06, oh], [w + oh, high + slope * oh - 0.06, oh], [w + oh, y - slope * oh - 0.06, -depth - oh], [-oh, y - slope * oh - 0.06, -depth - oh], [0, -1, slope], shade(color, 0.4));
    frect(f, 0, w, y, high - 0.03, 0, wallColor, wallStyle, wallP);
    ftri(f, [0, y, 0], [0, high - 0.03, 0], [0, y, -depth], [-1, 0, 0], wallColor, wallStyle, wallP);
    ftri(f, [w, y, 0], [w, high - 0.03, 0], [w, y, -depth], [1, 0, 0], wallColor, wallStyle, wallP);
    fbox(f, -oh, w + oh, high + slope * oh - 0.08, high + slope * oh + 0.02, oh - 0.04, oh + 0.04, shade(color, 0.6), STYLE.metal);
  }

  return {
    lit, glow, emit, paint, pool, art, kelvin,
    X, Z, box, fbox, cyl, sphere, ebox, febox, esphere, fquad, ftri, frect, fglow, fpaint, fpool, hquad, top,
    holesOn, wall, block, parapet, railing, pipe, acWall, windowAt, windows, sign, awning, armLamp, shop, blade, stack,
    tank, acRoof, vent, skylight, antenna, dish, bulkhead, billboard, strings, post, planter, laundry, fireEscape, gableRoof, shedRoof,
    rbox, pyramid, poster, vendor, aboard,
  };
}

const LOOKS = [
  { wall: 0xf0e6cc, dado: 0x4f6e58, rail: 0x2a2622, a: 0xc8bda6, b: 0x6e675c, mat: 0x4a3226, door: 0x6a4a36, metal: 0xa8925a },
  { wall: 0xd6e0c8, dado: 0x86603f, rail: 0x2e2620, a: 0xccbe9e, b: 0x7c5a42, mat: 0x3c3a30, door: 0x74523a, metal: 0x9a9c9e },
  { wall: 0xecd6a8, dado: 0x86443a, rail: 0x2a2220, a: 0xc4c2ba, b: 0x5c6064, mat: 0x40342c, door: 0x56322a, metal: 0xa8925a },
  { wall: 0xd0d8dc, dado: 0x4e5c6a, rail: 0x24282c, a: 0xcac4b6, b: 0x6c665e, mat: 0x33302c, door: 0x44505c, metal: 0x9a9c9e },
  { wall: 0xb85048, dado: 0x56261f, rail: 0x9a8744, a: 0x9a403a, b: 0x64282a, mat: 0x2a1614, door: 0x42201c, metal: 0xa8925a },
  { wall: 0xf2e8d2, dado: 0x76503a, rail: 0x9a8744, a: 0xd0c6b2, b: 0x4a423c, mat: 0x5a2a26, door: 0x664430, metal: 0xa8925a },
];
const PLAN = { D1: [0, 0], D2: [1, 3], D3: [0, 1], D4: [1, 2], D5: [0, 1], D6: [1, 0], D7: [1, 2], D8: [0, 3], D9: [0, 5], D10: [2, 4], D11: [2, 4] };
const NOTES = [[-2.4, 1.42, 0.22, 0.3, 0xe8e2d0], [-2.12, 1.12, 0.2, 0.26, 0xd9c060], [-2.1, 1.47, 0.28, 0.22, 0xe8e2d0], [-1.78, 1.16, 0.2, 0.26, 0xc98a84], [-1.76, 1.5, 0.3, 0.22, 0xe0dccc], [-1.5, 1.1, 0.13, 0.3, 0x9ab0bc], [-2.42, 1.1, 0.24, 0.24, 0xe4decc]];
const INKS = [[0x1e3a4a, 0xe0b050, 0xe8dcc0], [0x6a1e1a, 0xe8dcc0, 0xe0b050], [0x26302a, 0xd0603a, 0xe8dcc0]];

export function vestibule(B, door, index = 0) {
  const f = makeFrame(door.x, door.z, door.nx, door.nz);
  const hw = VESTIBULE.portalHalf;
  const pd = VESTIBULE.portal;
  const vd = VESTIBULE.depth;
  const L = -VESTIBULE.right;
  const R = VESTIBULE.left;
  const [kind, lookId] = PLAN[door.id] || [index % 2, index % 4];
  const C = LOOKS[lookId];
  const P = (q) => [f.ox + f.tx * q[0] + f.nx * q[2], q[1], f.oz + f.tz * q[0] + f.nz * q[2]];
  const quad = (a, b, c, d, n, color, k = 1) => {
    const from = B.vertexCount;
    B.quad(P(a), P(b), P(c), P(d), { color, normal: [f.tx * n[0] + f.nx * n[2], n[1], f.tz * n[0] + f.nz * n[2]] });
    const q = typeof k === 'number' ? [k, k, k, k] : k;
    const uv = B.uv;
    for (let i = from * 2; i < uv.length; i += 2) {
      const u = uv[i];
      const v = uv[i + 1];
      uv[i] = (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[3] * (1 - u) + q[2] * u) * v;
    }
  };
  const kw = (s) => 0.7 + 0.6 * Math.exp(-((s / 1.35) ** 2));
  const kf = (s, d) => 0.3 + 0.6 * Math.exp(-((s / 1.6) ** 2) - ((d + 1.9) / 1.1) ** 2);
  const kp = (s, d) => 0.16 + (kf(s, -pd) - 0.16) * (-d / pd);
  const band = (p, q, y0, y1, n, color, ka, kb, m0 = 1, m1 = m0) => quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], n, color, [ka * m0, kb * m0, kb * m1, ka * m1]);
  const run = (p, q, n, top, ka, kb = ka) => {
    band(p, q, BASE, 0.32, n, C.rail, ka, kb, 0.5);
    band(p, q, 0.32, 0.84, n, C.dado, ka, kb, 0.75, 0.88);
    band(p, q, 0.84, 0.9, n, C.wall, ka, kb, 0.8);
    band(p, q, 0.9, 1.0, n, C.dado, ka, kb, 0.9);
    band(p, q, 1.0, 1.06, n, C.rail, ka, kb, 0.9);
    band(p, q, 1.06, top, n, C.wall, ka, kb, 0.92, 1);
  };
  const on = (s0, s1, y0, y1, color, k = 1, lift = 0.02) => quad([s0, y0, lift - vd], [s1, y0, lift - vd], [s1, y1, lift - vd], [s0, y1, lift - vd], [0, 0, 1], color, k);
  const end = (d0, d1, y0, y1, color, k = 1, lift = 0.02) => quad([R - lift, y0, d0], [R - lift, y0, d1], [R - lift, y1, d1], [R - lift, y1, d0], [-1, 0, 0], color, k);

  quad([-hw, BASE, 0], [hw, BASE, 0], [hw, FLOOR, 0], [-hw, FLOOR, 0], [0, 0, 1], C.b, 0.16);
  const ps = [-hw, -0.5, 0.5, hw];
  const pw = [0, -0.28, -0.86, -pd];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const s0 = ps[i];
      const s1 = ps[i + 1];
      const d0 = pw[j];
      const d1 = pw[j + 1];
      quad([s0, FLOOR, d0], [s1, FLOOR, d0], [s1, FLOOR, d1], [s0, FLOOR, d1], [0, 1, 0], i === 1 && j === 1 ? C.mat : C.a, [kp(s0, d0), kp(s1, d0), kp(s1, d1), kp(s0, d1)]);
    }
  }
  run([-hw, 0], [-hw, -pd], [1, 0, 0], PORTAL_TOP, 0.1, 0.5);
  run([hw, 0], [hw, -pd], [-1, 0, 0], PORTAL_TOP, 0.1, 0.5);
  quad([-hw, PORTAL_TOP, 0], [hw, PORTAL_TOP, 0], [hw, PORTAL_TOP, -pd], [-hw, PORTAL_TOP, -pd], [0, -1, 0], C.wall, [0.1, 0.1, 0.5, 0.5]);

  const ns = 12;
  const nd = 4;
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nd; j++) {
      const s0 = L + ((R - L) * i) / ns;
      const s1 = L + ((R - L) * (i + 1)) / ns;
      const d0 = -pd - ((vd - pd) * j) / nd;
      const d1 = -pd - ((vd - pd) * (j + 1)) / nd;
      quad([s0, FLOOR, d0], [s1, FLOOR, d0], [s1, FLOOR, d1], [s0, FLOOR, d1], [0, 1, 0], (i + j) % 2 ? C.a : C.b, [kf(s0, d0), kf(s1, d0), kf(s1, d1), kf(s0, d1)]);
    }
  }
  quad([L, VEST_TOP, -pd], [R, VEST_TOP, -pd], [R, VEST_TOP, -vd], [L, VEST_TOP, -vd], [0, -1, 0], C.wall, [0.45, 0.6, 0.8, 0.5]);
  quad([-0.35, VEST_TOP - 0.02, -1.45], [0.35, VEST_TOP - 0.02, -1.45], [0.35, VEST_TOP - 0.02, -1.95], [-0.35, VEST_TOP - 0.02, -1.95], [0, -1, 0], 0xffffff, 9);
  const nodes = [L, -2.25, -1.6, -0.8, 0, 0.5, R];
  for (let i = 0; i < nodes.length - 1; i++) run([nodes[i], -vd], [nodes[i + 1], -vd], [0, 0, 1], VEST_TOP, kw(nodes[i]), kw(nodes[i + 1]));
  run([L, -pd], [L, -vd], [1, 0, 0], VEST_TOP, kw(L) * 0.8, kw(L));
  run([R, -pd], [R, -vd], [-1, 0, 0], VEST_TOP, kw(R) * 0.75, kw(R));
  run([L, -pd], [-hw, -pd], [0, 0, -1], VEST_TOP, 0.45, 0.6);
  run([hw, -pd], [R, -pd], [0, 0, -1], VEST_TOP, 0.6);
  quad([-hw, PORTAL_TOP, -pd], [hw, PORTAL_TOP, -pd], [hw, VEST_TOP, -pd], [-hw, VEST_TOP, -pd], [0, 0, -1], C.wall, 0.6);

  end(-1.3, -2.26, FLOOR, 2.14, C.rail, 0.7);
  end(-1.36, -2.2, FLOOR, 2.08, C.door, 0.8, 0.03);
  end(-1.5, -2.06, 1.12, 1.92, 0xfff0d2, 2.4, 0.04);
  end(-1.76, -1.8, 1.12, 1.92, C.door, 0.8, 0.05);
  end(-1.41, -1.45, 0.98, 1.1, C.metal, 1.4, 0.05);

  if (kind === 0) {
    on(-0.72, 0.72, 1.0, 1.78, C.rail, 0.9);
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 2; j++) {
        const a = -0.67 + i * 0.27;
        const y = 1.05 + j * 0.355;
        on(a, a + 0.26, y, y + 0.325, C.metal, 1, 0.03);
        on(a + 0.05, a + 0.21, y + 0.225, y + 0.25, 0x14110e, 0.5, 0.04);
        on(a + 0.06, a + 0.2, y + 0.07, y + 0.12, 0xe0d8c4, 1.2, 0.04);
      }
    }
    on(-0.18, 0.18, 1.86, 1.95, 0xffffff, 14, 0.05);
    on(-2.52, -1.28, 1.0, 1.84, C.rail, 0.8);
    on(-2.47, -1.33, 1.05, 1.79, 0x9a7a52, 1, 0.03);
    for (const [s, y, w, h, c] of NOTES) on(s, s + w, y, y + h, c, 1.15, 0.04);
  } else if (kind === 1) {
    on(-0.64, 0.64, 0.98, 1.9, C.rail, 0.8);
    on(-0.58, 0.58, 1.04, 1.84, 0x1c2024, 0.8, 0.03);
    on(-0.5, 0.5, 1.7, 1.78, 0xe8c070, 2.2, 0.04);
    for (let j = 0; j < 6; j++) {
      const y = 1.1 + j * 0.095;
      on(-0.5, -0.38, y, y + 0.05, 0xc9b27a, 1.6, 0.04);
      on(-0.32, 0.02 + ((j * 5) % 4) * 0.12, y, y + 0.05, 0xe0d8c4, 1.4, 0.04);
    }
    on(-0.4, 0.4, 1.93, 1.97, 0xffffff, 12, 0.06);
    on(-1.82, -1.4, 0.92, 1.6, 0x8f2a22, 1);
    on(-1.77, -1.45, 0.98, 1.54, 0x2a1210, 0.9, 0.03);
    on(-1.68, -1.54, 1.02, 1.4, 0xb8342a, 1.4, 0.04);
    on(-1.65, -1.57, 1.4, 1.48, 0x1a1a1a, 0.8, 0.04);
    on(-2.64, -2.04, 1.08, 1.9, C.rail, 0.8);
    on(-2.59, -2.09, 1.13, 1.85, 0x8c9a9e, 1.1, 0.03);
  } else {
    [-0.4, 0.4].forEach((c, i) => {
      const [bg, motif, strip] = INKS[(i + index) % 3];
      on(c - 0.34, c + 0.34, 0.96, 1.92, C.rail, 0.9);
      on(c - 0.29, c + 0.29, 1.01, 1.87, bg, 1.5, 0.03);
      quad([c, 1.42, 0.04 - vd], [c + 0.17, 1.59, 0.04 - vd], [c, 1.76, 0.04 - vd], [c - 0.17, 1.59, 0.04 - vd], [0, 0, 1], motif, 1.5);
      on(c - 0.23, c + 0.23, 1.08, 1.17, strip, 1.5, 0.04);
      on(c - 0.16, c + 0.16, 1.22, 1.27, strip, 1.2, 0.04);
      on(c - 0.22, c + 0.22, 1.945, 1.975, 0xffffff, 12, 0.06);
    });
    on(-2.5, -1.3, 0.92, 1.92, C.rail, 0.9);
    on(-2.42, -1.38, 1.14, 1.84, 0xfff0d0, 2.8, 0.03);
    for (const s of [-2.16, -1.9, -1.64]) on(s - 0.012, s + 0.012, 1.14, 1.84, 0x2a2018, 0.6, 0.04);
    on(-2.42, -1.38, 1.6, 1.625, 0x2a2018, 0.6, 0.045);
    quad([-2.56, 1.1, -vd], [-1.24, 1.1, -vd], [-1.24, 1.1, 0.16 - vd], [-2.56, 1.1, 0.16 - vd], [0, 1, 0], C.door, 1);
    quad([-2.56, 1.04, 0.16 - vd], [-1.24, 1.04, 0.16 - vd], [-1.24, 1.1, 0.16 - vd], [-2.56, 1.1, 0.16 - vd], [0, 0, 1], C.door, 0.8);
    on(-2.2, -1.6, 1.96, 2.04, 0xe8c070, 3, 0.03);
  }
}
