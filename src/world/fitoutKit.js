import { Color, Mesh } from 'three';

export const STEEL = 0xa9b1b8;
export const STEEL_DARK = 0x5a6269;
export const CASE = 0x12161b;
export const DARK = 0x1b2026;
export const KERB = 0x6f7377;

const _c = new Color();

export function hdr(color, gain = 1) {
  const c = color && color.isColor ? color : _c.set(color);
  return new Color().setRGB(c.r * gain, c.g * gain, c.b * gain);
}

export function createKit(ctx) {
  const { geo, mat } = ctx;
  const builders = new Map();
  const counts = { faces: 0, screens: 0, lamps: 0 };

  function builder(key) {
    let b = builders.get(key);
    if (!b) {
      b = new geo.Builder();
      builders.set(key, b);
    }
    return b;
  }

  function quadUV(b, cx, cy, cz, nx, nz, w, h, uv, color) {
    const rx = nz;
    const rz = -nx;
    const hw = w / 2;
    const hh = h / 2;
    const corners = [
      [cx - rx * hw, cy - hh, cz - rz * hw],
      [cx + rx * hw, cy - hh, cz + rz * hw],
      [cx + rx * hw, cy + hh, cz + rz * hw],
      [cx - rx * hw, cy + hh, cz - rz * hw],
    ];
    const t = uv.rot
      ? [[uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1], [uv.u0, uv.v0]]
      : [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]];
    const p = corners.map((q, i) => [q[0], q[1], q[2], t[i][0], t[i][1]]);
    const n = [nx, 0, nz];
    b.tri(p[0], p[1], p[2], color, n);
    b.tri(p[0], p[2], p[3], color, n);
  }

  function wing(zone, swap) {
    const pt = (a, y, c) => (swap ? [c, y, a] : [a, y, c]);
    const api = {
      zone,
      swap,
      pt,
      vec(da, dy, dc) {
        return swap ? [dc, dy, da] : [da, dy, dc];
      },
      box(kind, a, y, c, sa, sy, sc, color) {
        const b = builder(`${kind}|${zone}`);
        if (swap) b.box(c, y, a, sc, sy, sa, { color });
        else b.box(a, y, c, sa, sy, sc, { color });
        return api;
      },
      span(kind, a0, y0, c0, a1, y1, c1, color) {
        return api.box(kind, (a0 + a1) / 2, (y0 + y1) / 2, (c0 + c1) / 2, a1 - a0, y1 - y0, c1 - c0, color);
      },
      cyl(kind, a, y, c, r, h, color, axis = 'y', seg = 10, r2) {
        const world = axis === 'a' ? (swap ? 'z' : 'x') : axis === 'c' ? (swap ? 'x' : 'z') : undefined;
        const p = pt(a, y, c);
        builder(`${kind}|${zone}`).cyl(p[0], p[1], p[2], r, h, { color, axis: world, seg, r2 });
        return api;
      },
      ball(kind, a, y, c, r, color, sy) {
        const p = pt(a, y, c);
        builder(`${kind}|${zone}`).sphere(p[0], p[1], p[2], r, { color, sy, seg: 10 });
        return api;
      },
      lamp(a, y, c, sa, sy, sc, color) {
        const b = builder('lamp|all');
        counts.lamps++;
        if (swap) b.box(c, y, a, sc, sy, sa, { color });
        else b.box(a, y, c, sa, sy, sc, { color });
        return api;
      },
      face(slot, a, y, c, na, nc, w, h, gain = 2, tint = 0xffffff) {
        if (!slot) throw new Error('fitout: missing atlas slot');
        const p = pt(a, y, c);
        counts.faces++;
        quadUV(builder('glow|all'), p[0], p[1], p[2], swap ? nc : na, swap ? na : nc, w, h, slot, hdr(tint, gain));
        return api;
      },
      screen(rect, a, y, c, na, nc, w, h) {
        const p = pt(a, y, c);
        counts.screens++;
        quadUV(builder('screen|all'), p[0], p[1], p[2], swap ? nc : na, swap ? na : nc, w, h, rect, 0xffffff);
        return api;
      },
    };
    return api;
  }

  function finish(group, atlasTexture, screenTexture) {
    let triangles = 0;
    for (const [key, b] of builders) {
      if (b.vertexCount === 0) continue;
      const [kind, zone] = key.split('|');
      let material;
      if (kind === 'paint') material = mat.std(zone, { vertexColors: true, roughness: 0.56, metalness: 0.05 });
      else if (kind === 'steel') material = mat.std(zone, { vertexColors: true, roughness: 0.34, metalness: 0.82 });
      else if (kind === 'glass') material = mat.glass(zone, { color: 0xc4dce6, opacity: 0.2, roughness: 0.08 });
      else if (kind === 'glow') material = mat.glow({ map: atlasTexture, vertexColors: true });
      else if (kind === 'lamp') material = mat.glow({ vertexColors: true });
      else if (kind === 'screen') material = mat.glow({ map: screenTexture, intensity: 2.3 });
      else throw new Error(`fitout: unknown kind ${kind}`);
      const mesh = new Mesh(b.build(), material);
      mesh.name = `fitout-${kind}-${zone}`;
      if (kind === 'glass') mesh.renderOrder = 2;
      triangles += b.vertexCount / 3;
      group.add(mesh);
    }
    return triangles;
  }

  return { wing, finish, counts };
}

export function glassRun(w, a0, c0, a1, c1, yb, o = {}) {
  const alongA = Math.abs(a1 - a0) > Math.abs(c1 - c0);
  const t = o.t || 0.07;
  const base = o.base || 0.1;
  const top = o.top || 1.1;
  const am = (a0 + a1) / 2;
  const cm = (c0 + c1) / 2;
  const len = alongA ? a1 - a0 : c1 - c0;
  const pane = top - 0.05 - base;
  const mid = yb + base + pane / 2;
  w.box('paint', am, yb + base / 2, cm, alongA ? len : t, base, alongA ? t : len, o.baseColor === undefined ? CASE : o.baseColor);
  w.box('glass', am, mid, cm, alongA ? len : 0.016, pane, alongA ? 0.016 : len);
  w.box('steel', am, yb + top - 0.025, cm, alongA ? len : 0.06, 0.05, alongA ? 0.06 : len, STEEL);
  const from = alongA ? a0 : c0;
  const to = o.stop === undefined ? (alongA ? a1 : c1) : o.stop;
  const n = Math.max(1, Math.round((to - from) / (o.pitch || 1.5)));
  for (let i = 0; i <= n; i++) {
    const at = from + 0.02 + (i / n) * (to - from - 0.04);
    w.box('steel', alongA ? at : am, mid, alongA ? cm : at, alongA ? 0.04 : 0.05, pane, alongA ? 0.05 : 0.04, STEEL_DARK);
  }
  return w;
}
