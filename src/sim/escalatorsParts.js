import { Color } from 'three';
import { ESC, SIN_S, SLOPE } from '../config.js';

export const HR = ESC.handrail;
export const RN = 1 / Math.PI;
export const LOOP = 2 * RN;
export const OVER = 0.3;
export const DECK = LOOP - 0.045;
export const SKIRT_TOP = DECK + 0.1;
export const BASE_END = 0.64;
export const HALF = ESC.unitWidth / 2;
export const BAND = ESC.stepWidth / 2;
export const RAIL = 0.5;
export const TRUSS = ESC.truss;
export const PLATE = 0.035;
export const SPROCKET_Q = 0.48;
const PANEL = 1.2;

function tone(hex, metal, rough, scale = 1) {
  return { color: new Color(hex).multiplyScalar(scale), metal, rough };
}

export const TONES = {
  steel: tone(0xb4bbc1, 0.5, 0.45),
  steelAlt: tone(0xb4bbc1, 0.5, 0.45, 0.88),
  deck: tone(0xc8ced3, 0.6, 0.34),
  skirt: tone(0x5d636a, 0.5, 0.42),
  soffit: tone(0x9199a0, 0.45, 0.55),
  soffitAlt: tone(0x9199a0, 0.45, 0.55, 0.88),
  paint: tone(0x464d55, 0.1, 0.6),
  liner: tone(0x1b1e22, 0, 2),
  plate: tone(0x9da3a8, 0.8, 0.48),
  seam: tone(0x2a2c2f, 0.2, 0.6),
  comb: tone(0xe2b213, 0.1, 0.5),
  guide: tone(0x868d93, 0.8, 0.4),
  belt: tone(0x17181a, 0, 0.55),
  wheel: tone(0x8a9097, 0.7, 0.45),
  wheelDark: tone(0x33373d, 0.5, 0.5),
};

export function bankFrame(e) {
  const alongX = e.axis === 'x';
  return {
    pt(h, y, w) {
      const a = e.topA + e.sign * h;
      return alongX ? [a, y, w] : [w, y, a];
    },
    dir(nh, ny, nw) {
      return alongX ? [e.sign * nh, ny, nw] : [nw, ny, e.sign * nh];
    },
  };
}

export const PLAIN_FRAME = {
  pt(h, y, w) {
    return [h, y, w];
  },
  dir(nh, ny, nw) {
    return [nh, ny, nw];
  },
};

export function knees(E) {
  const t1 = ESC.kneeTop * Math.tan(SLOPE / 2);
  const t2 = ESC.kneeBottom * Math.tan(SLOPE / 2);
  const s1 = -E.hStart - t1;
  const s2 = s1 + ESC.kneeTop * SLOPE;
  const s3 = s2 + E.spec.rise / SIN_S - t1 - t2;
  const s4 = s3 + ESC.kneeBottom * SLOPE;
  return { s1, s2, s3, s4 };
}

export function pathFrames(E, u0, u1, panel = 0, arcSeg = 6) {
  const k = knees(E);
  const us = [u0];
  const push = (u) => {
    if (u > us[us.length - 1] + 1e-6 && u < u1 - 1e-6) us.push(u);
  };
  push(k.s1);
  for (let i = 1; i <= arcSeg; i++) push(k.s1 + ((k.s2 - k.s1) * i) / arcSeg);
  const n = panel > 0 ? Math.max(1, Math.round((k.s3 - k.s2) / panel)) : 1;
  for (let i = 1; i <= n; i++) push(k.s2 + ((k.s3 - k.s2) * i) / n);
  for (let i = 1; i <= arcSeg; i++) push(k.s3 + ((k.s4 - k.s3) * i) / arcSeg);
  us.push(u1);
  const tmp = { h: 0, y: 0, ang: 0 };
  const bay = (k.s3 - k.s2) / n;
  return us.map((u, i) => {
    E.visible(u, tmp);
    const mid = i < us.length - 1 ? (u + us[i + 1]) / 2 : u;
    const alt = mid > k.s2 && mid < k.s3 && Math.floor((mid - k.s2) / bay) % 2 === 1;
    return { u, h: tmp.h, y: tmp.y, nh: Math.sin(tmp.ang), ny: Math.cos(tmp.ang), alt };
  });
}

export function loopFrames(E, arcSeg = 6, newelSeg = 8) {
  const k = knees(E);
  const top = pathFrames(E, -OVER, E.Lv + OVER, 0, arcSeg);
  const out = [];
  for (const f of top) out.push({ h: f.h, y: f.y + HR, nh: f.nh, ny: f.ny, s: f.u });
  const b = top[top.length - 1];
  for (let i = 1; i < newelSeg; i++) {
    const a = (Math.PI * i) / newelSeg;
    out.push({ h: b.h + RN * Math.sin(a), y: b.y + HR - RN + RN * Math.cos(a), nh: Math.sin(a), ny: Math.cos(a), s: E.Lv + OVER + a / Math.PI });
  }
  let s = E.Lv + OVER + 1;
  for (let i = top.length - 1; i >= 0; i--) {
    const f = top[i];
    if (i < top.length - 1) {
      const g = top[i + 1];
      const um = (f.u + g.u) / 2;
      const scale = um > k.s1 && um < k.s2 ? (ESC.kneeTop - LOOP) / ESC.kneeTop : um > k.s3 && um < k.s4 ? (ESC.kneeBottom + LOOP) / ESC.kneeBottom : 1;
      s += (g.u - f.u) * scale;
    }
    out.push({ h: f.h - LOOP * f.nh, y: f.y + HR - LOOP * f.ny, nh: -f.nh, ny: -f.ny, s });
  }
  const a0 = top[0];
  for (let i = 1; i < newelSeg; i++) {
    const a = Math.PI + (Math.PI * i) / newelSeg;
    out.push({ h: a0.h + RN * Math.sin(a), y: a0.y + HR - RN + RN * Math.cos(a), nh: Math.sin(a), ny: Math.cos(a), s: s + i / newelSeg });
  }
  out.push({ ...out[0], s: s + 1 });
  out.top = top.length;
  out.newel = newelSeg;
  return out;
}

export function line(pts, mats, closed = false) {
  const out = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const m = Array.isArray(mats) ? mats[i] : mats;
    out.push({ a: pts[i], b: pts[(i + 1) % pts.length], m: m.m || m, m2: m.m2 || null });
  }
  return out;
}

function ringPoint(f, p) {
  const dn = p.dn || 0;
  let y = f.y + (p.dv || 0) + dn * f.ny;
  if (p.floor !== undefined && y < p.floor) y = p.floor;
  return [f.h + dn * f.nh, y, p.w];
}

export function writer(builder, F) {
  const world = (p, u, v) => {
    const q = F.pt(p[0], p[1], p[2]);
    q.push(u, v);
    return q;
  };

  function tri(a, b, c, m, hint) {
    builder.tri(world(a, m.metal, m.rough), world(b, m.metal, m.rough), world(c, m.metal, m.rough), m.color, F.dir(hint[0], hint[1], hint[2]));
  }

  function quad(a, b, c, d, m, hint) {
    const n = F.dir(hint[0], hint[1], hint[2]);
    const A = world(a, m.metal, m.rough);
    const B = world(b, m.metal, m.rough);
    const C = world(c, m.metal, m.rough);
    const D = world(d, m.metal, m.rough);
    builder.tri(A, B, C, m.color, n);
    builder.tri(A, C, D, m.color, n);
  }

  function quadUV(a, b, c, d, color, hint) {
    const n = F.dir(hint[0], hint[1], hint[2]);
    const A = world(a, a[3], a[4]);
    const B = world(b, b[3], b[4]);
    const C = world(c, c[3], c[4]);
    const D = world(d, d[3], d[4]);
    builder.tri(A, B, C, color, n);
    builder.tri(A, C, D, color, n);
  }

  function box(h0, h1, y0, y1, w0, w1, m, faces = {}) {
    const pick = (key) => (faces[key] === undefined ? m : faces[key]);
    if (pick('wLo')) quad([h0, y0, w0], [h1, y0, w0], [h1, y1, w0], [h0, y1, w0], pick('wLo'), [0, 0, -1]);
    if (pick('wHi')) quad([h0, y0, w1], [h1, y0, w1], [h1, y1, w1], [h0, y1, w1], pick('wHi'), [0, 0, 1]);
    if (pick('yHi')) quad([h0, y1, w0], [h1, y1, w0], [h1, y1, w1], [h0, y1, w1], pick('yHi'), [0, 1, 0]);
    if (pick('yLo')) quad([h0, y0, w0], [h1, y0, w0], [h1, y0, w1], [h0, y0, w1], pick('yLo'), [0, -1, 0]);
    if (pick('hLo')) quad([h0, y0, w0], [h0, y1, w0], [h0, y1, w1], [h0, y0, w1], pick('hLo'), [-1, 0, 0]);
    if (pick('hHi')) quad([h1, y0, w0], [h1, y1, w0], [h1, y1, w1], [h1, y0, w1], pick('hHi'), [1, 0, 0]);
  }

  function beam(h0, y0, h1, y1, w0, w1, t, m) {
    const dh = h1 - h0;
    const dy = y1 - y0;
    const len = Math.hypot(dh, dy) || 1;
    const ph = (-dy / len) * t * 0.5;
    const py = (dh / len) * t * 0.5;
    const a0 = [h0 + ph, y0 + py];
    const a1 = [h0 - ph, y0 - py];
    const b0 = [h1 + ph, y1 + py];
    const b1 = [h1 - ph, y1 - py];
    quad([a0[0], a0[1], w1], [b0[0], b0[1], w1], [b1[0], b1[1], w1], [a1[0], a1[1], w1], m, [0, 0, 1]);
    quad([a0[0], a0[1], w0], [b0[0], b0[1], w0], [b1[0], b1[1], w0], [a1[0], a1[1], w0], m, [0, 0, -1]);
    quad([a0[0], a0[1], w0], [b0[0], b0[1], w0], [b0[0], b0[1], w1], [a0[0], a0[1], w1], m, [ph, py, 0]);
    quad([a1[0], a1[1], w0], [b1[0], b1[1], w0], [b1[0], b1[1], w1], [a1[0], a1[1], w1], m, [-ph, -py, 0]);
  }

  function sweep(frames, segs, o = {}) {
    for (const seg of segs) {
      const p = o.flip ? seg.b : seg.a;
      const q = o.flip ? seg.a : seg.b;
      const dw = q.w - p.w;
      const da = (q.dv || 0) + (q.dn || 0) - (p.dv || 0) - (p.dn || 0);
      let pa = ringPoint(frames[0], p);
      let qa = ringPoint(frames[0], q);
      for (let i = 0; i < frames.length - 1; i++) {
        const f = frames[i];
        const g = frames[i + 1];
        const pb = ringPoint(g, p);
        const qb = ringPoint(g, q);
        const hint = [-dw * f.nh, -dw * f.ny, da];
        if (o.uv) {
          quadUV(o.uv(pa, f, p), o.uv(pb, g, p), o.uv(qb, g, q), o.uv(qa, f, q), seg.m.color, hint);
        } else {
          quad(pa, pb, qb, qa, o.alt && f.alt && seg.m2 ? seg.m2 : seg.m, hint);
        }
        pa = pb;
        qa = qb;
      }
    }
  }

  return { builder, F, tri, quad, quadUV, box, beam, sweep };
}

export function buildUnit(E, o) {
  const e = E.spec;
  const lane = e.lane;
  const outer = lane > 30.5;
  const stair = !!e.open;
  const floor = stair ? e.botY - 0.02 : undefined;
  const S = o.solid;
  const frames = pathFrames(E, -BASE_END, E.Lv + BASE_END, PANEL);
  const glassFrames = pathFrames(E, -OVER, E.Lv + OVER, 0);
  const ledFrames = pathFrames(E, 0.02, E.Lv - 0.02, 0);
  const loop = loopFrames(E);
  const clad = { m: TONES.steel, m2: TONES.steelAlt };
  const lower = { m: TONES.soffit, m2: TONES.soffitAlt };
  const joints = Math.round(E.Lv / PANEL);
  const tmp = { h: 0, y: 0, ang: 0 };

  for (const side of [-1, 1]) {
    const kind = outer ? (side > 0 ? 'open' : 'between') : side > 0 ? 'between' : 'clad';
    const at = (q) => lane + side * q;
    const flip = side < 0;
    const deckTop = (q) => ({ w: at(q), dv: HR, dn: -DECK });
    const pts = [];
    const mats = [];
    if (kind === 'open') {
      pts.push({ w: at(HALF), dv: stair ? -TRUSS : -0.12, floor });
      mats.push(clad);
      if (stair) {
        pts.push({ w: at(HALF), dv: HR, dn: -DECK - 0.03 }, { w: at(HALF + 0.1), dv: HR, dn: -DECK - 0.03 });
        mats.push(TONES.deck, TONES.deck);
      }
      pts.push(deckTop(stair ? HALF + 0.1 : HALF));
    } else if (kind === 'clad') {
      pts.push({ w: at(HALF), dv: -TRUSS, floor }, { w: at(HALF), dv: -0.12, floor }, deckTop(HALF));
      mats.push(lower, clad);
    } else {
      pts.push({ w: at(HALF + 0.025), dv: HR, dn: -DECK - 0.06 }, deckTop(HALF + 0.025));
      mats.push(TONES.deck);
    }
    pts.push(deckTop(BAND + 0.055), { w: at(BAND), dv: HR, dn: -SKIRT_TOP }, { w: at(BAND), dn: -0.22 });
    mats.push(TONES.deck, TONES.deck, TONES.skirt);
    S.sweep(frames, line(pts, mats), { flip, alt: true });

    for (const end of [-1, 1]) {
      const f = end < 0 ? frames[0] : frames[frames.length - 1];
      const qo = kind === 'between' ? HALF + 0.025 : HALF;
      const poly = [[BAND, -0.05], [BAND, HR - SKIRT_TOP], [BAND + 0.055, HR - DECK], [qo, HR - DECK], [qo, -0.05]].map(([q, y]) => [f.h, f.y + y, at(q)]);
      for (const [a, b, c] of [[2, 3, 4], [2, 4, 0], [2, 0, 1]]) S.tri(poly[a], poly[b], poly[c], TONES.steel, [end, 0, 0]);
      const boarding = (end < 0) === (e.dir === 'down');
      const u0 = boarding ? 0 : 0.5;
      const hs = f.h + end * 0.004;
      const yc = f.y + 0.2;
      const r = 0.075;
      const wc = at(RAIL);
      o.sign.quadUV([hs, yc - r, wc - r, u0, 0], [hs, yc - r, wc + r, u0 + 0.5, 0], [hs, yc + r, wc + r, u0 + 0.5, 1], [hs, yc + r, wc - r, u0, 1], o.signColor, [end, 0, 0]);
    }

    const wg = at(RAIL);
    o.glass.sweep(glassFrames, [{ a: { w: wg, dv: HR, dn: -DECK }, b: { w: wg, dv: HR, dn: -0.05 }, m: TONES.steel, m2: null }]);
    for (const end of [-1, 1]) {
      const f = end < 0 ? glassFrames[0] : glassFrames[glassFrames.length - 1];
      const cy = f.y + HR - RN;
      const rho = RN - 0.05;
      const a0 = end < 0 ? Math.PI : 0;
      for (let i = 0; i < 8; i++) {
        const a = a0 + (Math.PI * i) / 8;
        const b = a0 + (Math.PI * (i + 1)) / 8;
        o.glass.tri([f.h, cy, wg], [f.h + rho * Math.sin(a), cy + rho * Math.cos(a), wg], [f.h + rho * Math.sin(b), cy + rho * Math.cos(b), wg], TONES.steel, [0, 0, 1]);
      }
    }

    for (let i = 0; i <= joints; i++) {
      E.visible((E.Lv * i) / joints, tmp);
      const nh = Math.sin(tmp.ang);
      const ny = Math.cos(tmp.ang);
      S.beam(tmp.h - DECK * nh, tmp.y + HR - DECK * ny, tmp.h - 0.05 * nh, tmp.y + HR - 0.05 * ny, wg - 0.007, wg + 0.007, 0.014, TONES.guide);
    }

    const belt = [[-0.04, -0.013, 0], [0.04, -0.013, 0], [0.04, 0.004, 1], [0.026, 0.015, 1], [-0.026, 0.015, 1], [-0.04, 0.004, 1]].map(([dw, dn, v]) => ({ w: wg + dw, dn, v }));
    S.sweep(loop, line(belt, TONES.belt, true), { uv: (pt, f, p) => [pt[0], pt[1], pt[2], 100 + E.dirSign * f.s, p.v] });
    const guide = [[-0.018, -0.05], [0.018, -0.05], [0.018, -0.013], [-0.018, -0.013]].map(([dw, dn]) => ({ w: wg + dw, dn }));
    S.sweep(loop.slice(0, loop.top + loop.newel), line(guide, TONES.guide, true));
    S.sweep(loop.slice(loop.length - loop.newel - 1), line(guide, TONES.guide, true));

    const lt = -(SKIRT_TOP + 0.012);
    const led = [{ w: at(BAND), dv: HR, dn: lt }, { w: at(BAND - 0.014), dv: HR, dn: lt }, { w: at(BAND - 0.014), dv: HR, dn: lt - 0.022 }];
    o.glow.sweep(ledFrames, line(led, o.led), { flip });
  }
}

function plates(S, G, lamp, E, lanes, w0, w1, stair) {
  const e = E.spec;
  const wm = stair ? w1 + 0.1 : w1;
  const up = [0, 1, 0];
  for (const end of [-1, 1]) {
    const hc = end < 0 ? E.hStart : E.hEnd;
    const y0 = end < 0 ? e.topY : e.botY;
    const yt = y0 + PLATE;
    const yb = y0 - 0.02;
    const hp = hc + end * ESC.plate;
    const hk = hc + end * 0.11;
    const lip = hc - end * 0.012;
    S.quad([hp, yt, w0], [hk, yt, w0], [hk, yt, wm], [hp, yt, wm], TONES.plate, up);
    S.quad([hp, yb, w0], [hp, yt, w0], [hp, yt, wm], [hp, yb, wm], TONES.plate, [end, 0, 0]);
    S.quad([hp, yb, w0], [hk, yb, w0], [hk, yt, w0], [hp, yt, w0], TONES.plate, [0, 0, -1]);
    S.quad([hp, yb, wm], [hk, yb, wm], [hk, yt, wm], [hp, yt, wm], TONES.plate, [0, 0, 1]);
    const far = stair && end < 0 ? 0 : hc;
    for (const [a, b] of [[w0, lanes[0] - BAND], [lanes[0] + BAND, lanes[1] - BAND], [lanes[1] + BAND, wm]]) {
      S.quad([hk, yt, a], [far, yt, a], [far, yt, b], [hk, yt, b], TONES.plate, up);
    }
    const ya = y0 + ESC.tread + 0.002;
    const ha = lip + (hk - lip) * 0.12;
    const hb = lip + (hk - lip) * 0.32;
    const la = ya + (yt - ya) * 0.12 + 0.003;
    const lb = ya + (yt - ya) * 0.32 + 0.003;
    for (const lane of lanes) {
      S.quad([hk, yt, lane - BAND], [lip, ya, lane - BAND], [lip, ya, lane + BAND], [hk, yt, lane + BAND], TONES.comb, up);
      G.quad([ha, la, lane - BAND + 0.03], [hb, lb, lane - BAND + 0.03], [hb, lb, lane + BAND - 0.03], [ha, la, lane + BAND - 0.03], lamp, up);
    }
    for (const d of [0.38, 0.66]) {
      const h = hc + end * d;
      S.quad([h - 0.007, yt + 0.002, w0 + 0.05], [h + 0.007, yt + 0.002, w0 + 0.05], [h + 0.007, yt + 0.002, wm - 0.05], [h - 0.007, yt + 0.002, wm - 0.05], TONES.seam, up);
    }
  }
}

export function buildBank(inner, outer, o) {
  const E = outer;
  const e = E.spec;
  const stair = !!e.open;
  const S = o.solid;
  const w0 = inner.spec.lane - HALF;
  const w1 = outer.spec.lane + HALF;
  const frames = pathFrames(E, -ESC.plate, E.Lv + ESC.plate, PANEL);
  const runFrames = pathFrames(E, 0.3, E.Lv - 0.3, 0);
  const boxAt = (wa, wb, lo, hi, key) => [{ w: wa, [key]: lo }, { w: wb, [key]: lo }, { w: wb, [key]: hi }, { w: wa, [key]: hi }];

  if (!stair) {
    const slab = [{ w: w0, dv: -TRUSS }, { w: w1, dv: -TRUSS }, { w: w1, dv: -TRUSS + 0.03 }, { w: w0, dv: -TRUSS + 0.03 }];
    S.sweep(frames, line(slab, [{ m: TONES.soffit, m2: TONES.soffitAlt }, TONES.paint, TONES.liner, TONES.steel], true), { alt: true });
    for (const [f, d] of [[frames[0], -1], [frames[frames.length - 1], 1]]) {
      S.quad([f.h, f.y - TRUSS, w0], [f.h, f.y - TRUSS, w1], [f.h, f.y, w1], [f.h, f.y, w0], TONES.soffit, [d, 0, 0]);
    }
    S.sweep(frames, line(boxAt(w1 - 0.08, w1, -TRUSS + 0.03, -TRUSS + 0.14, 'dv'), TONES.paint, true));
    S.sweep(frames, line(boxAt(w1 - 0.08, w1, -0.24, -0.12, 'dv'), TONES.paint, true));
    S.sweep(runFrames, line(boxAt(w1 - 0.19, w1 - 0.15, -0.34, -0.3, 'dn'), TONES.wheelDark, true));
    S.sweep(runFrames, line(boxAt(w1 - 0.19, w1 - 0.15, -0.54, -0.5, 'dn'), TONES.wheelDark, true));
    S.sweep(frames, [{ a: { w: w1 - 2 * HALF + 0.02, dv: -TRUSS + 0.03 }, b: { w: w1 - 2 * HALF + 0.02, dv: -0.14 }, m: TONES.liner, m2: null }]);
    const span = E.Lv + 0.8;
    const bays = Math.round(span / PANEL);
    const tmp = { h: 0, y: 0, ang: 0 };
    const posts = [];
    let last = 0;
    for (let i = 0; i <= bays; i++) {
      const u = -0.4 + (span * i) / bays;
      E.visible(u, tmp);
      posts.push({ u, h: tmp.h, top: tmp.y - 0.24, bot: tmp.y - TRUSS + 0.14 });
      if (tmp.y - TRUSS >= e.botY) last = i;
    }
    posts.forEach((p, i) => {
      if (i > last) return;
      S.beam(p.h, p.bot, p.h, p.top, w1 - 0.075, w1 - 0.005, 0.07, TONES.paint);
      const q = posts[i + 1];
      if (i === last) return;
      if (i % 2 === 0) S.beam(p.h, p.top, q.h, q.bot, w1 - 0.06, w1 - 0.02, 0.05, TONES.paint);
      else S.beam(p.h, p.bot, q.h, q.top, w1 - 0.06, w1 - 0.02, 0.05, TONES.paint);
    });
    const ub = posts[last].u;
    const uf = ub + (posts[last].bot - 0.14 - e.botY) / SIN_S;
    const boot = pathFrames(E, ub, uf, 0).concat(pathFrames(E, uf, E.Lv + ESC.plate, 0).slice(1));
    const wb = w1 + 0.012;
    S.sweep(boot, [{ a: { w: wb, dv: -TRUSS, floor: e.botY }, b: { w: wb, dv: -0.1, floor: e.botY }, m: TONES.steel, m2: null }]);
    const b0 = boot[0];
    S.quad([b0.h, b0.y - TRUSS, w1 - 0.08], [b0.h, b0.y - TRUSS, wb], [b0.h, b0.y - 0.1, wb], [b0.h, b0.y - 0.1, w1 - 0.08], TONES.steel, [-1, 0, 0]);
  }

  plates(S, o.glow, o.comb, E, [inner.spec.lane, outer.spec.lane], w0, w1, stair);
}

export function buildHousing(S, inner, outer, h0, yTop) {
  const E = outer;
  const w0 = inner.spec.lane - HALF;
  const w1 = outer.spec.lane + HALF;
  const h1 = E.hEnd + ESC.plate;
  const yb = E.spec.botY - TRUSS;
  S.box(h0, h1, yb, yb + 0.03, w0, w1, TONES.soffit, { yHi: TONES.liner, hLo: false });
  S.box(h1 - 0.03, h1, yb + 0.03, yTop, w0, w1, TONES.steel, { hLo: TONES.liner, yHi: false, yLo: false });
  S.box(h0, h1 - 0.03, yb + 0.03, yTop, w0, w0 + 0.03, TONES.steel, { wHi: TONES.liner, yHi: false, yLo: false, hLo: false, hHi: false });
  S.box(h0, h1 - 0.03, yb + 0.03, yb + 0.14, w1 - 0.08, w1, TONES.paint, { hLo: false, hHi: false, yLo: false });
  S.box(h0, h1 - 0.03, yTop - 0.1, yTop, w1 - 0.08, w1, TONES.paint, { hLo: false, hHi: false, yHi: false });
  const n = Math.max(2, Math.round((h1 - h0) / 0.9));
  for (let i = 0; i <= n; i++) {
    const h = h0 + 0.06 + ((h1 - h0 - 0.15) * i) / n;
    S.box(h - 0.035, h + 0.035, yb + 0.14, yTop - 0.1, w1 - 0.075, w1 - 0.005, TONES.paint, { yHi: false, yLo: false });
  }
}

export function sprocketGeometry(Builder) {
  const b = new Builder();
  const S = writer(b, PLAIN_FRAME);
  const radius = 0.33;
  const t = 0.02;
  const corner = (k) => {
    const a = ((30 + 60 * k) * Math.PI) / 180;
    return [radius * Math.sin(a), radius * Math.cos(a)];
  };
  for (let k = 0; k < 6; k++) {
    const p = corner(k);
    const q = corner(k + 1);
    const m = k % 2 ? TONES.wheel : TONES.wheelDark;
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0];
    S.quad([p[0], p[1], -t], [q[0], q[1], -t], [q[0], q[1], t], [p[0], p[1], t], TONES.wheel, mid);
    S.tri([0, 0, t], [p[0], p[1], t], [q[0], q[1], t], m, [0, 0, 1]);
    S.tri([0, 0, -t], [p[0], p[1], -t], [q[0], q[1], -t], m, [0, 0, -1]);
  }
  S.box(-0.06, 0.06, -0.06, 0.06, -0.05, 0.05, TONES.wheelDark);
  return b.build();
}
