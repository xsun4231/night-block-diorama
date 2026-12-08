export function createKit(ctx) {
  const builders = new Map();

  function builder(name) {
    let b = builders.get(name);
    if (!b) {
      b = new ctx.geo.Builder();
      builders.set(name, b);
    }
    return b;
  }

  function pen(name, axis) {
    const b = builder(name);
    const sw = axis === 'z';
    const P = (a, y, l) => (sw ? [l, y, a] : [a, y, l]);
    const self = {
      axis,
      P,
      box(a0, y0, l0, a1, y1, l1, color) {
        b.boxMinMax(P(a0, y0, l0), P(a1, y1, l1), { color });
        return self;
      },
      cylA(a0, a1, y, l, r, color, seg = 10) {
        const c = P((a0 + a1) / 2, y, l);
        b.cyl(c[0], c[1], c[2], r, a1 - a0, { axis: sw ? 'z' : 'x', color, seg });
        return self;
      },
      cylL(l0, l1, a, y, r, color, seg = 10) {
        const c = P(a, y, (l0 + l1) / 2);
        b.cyl(c[0], c[1], c[2], r, l1 - l0, { axis: sw ? 'x' : 'z', color, seg });
        return self;
      },
      cylY(a, l, y0, y1, r, color, seg = 10, r2 = undefined) {
        const c = P(a, (y0 + y1) / 2, l);
        b.cyl(c[0], c[1], c[2], r, y1 - y0, { color, seg, r2 });
        return self;
      },
      cylI(a0, y0, a1, y1, l, r, color, seg = 8) {
        const c = P((a0 + a1) / 2, (y0 + y1) / 2, l);
        const ang = Math.atan2(y0 - y1, a1 - a0);
        const len = Math.hypot(a1 - a0, y1 - y0);
        b.cyl(c[0], c[1], c[2], r, len, sw ? { axis: 'z', rx: ang, color, seg } : { axis: 'x', rz: -ang, color, seg });
        return self;
      },
      quad(p0, p1, p2, p3, color, n) {
        b.quad(P(p0[0], p0[1], p0[2]), P(p1[0], p1[1], p1[2]), P(p2[0], p2[1], p2[2]), P(p3[0], p3[1], p3[2]), { color, normal: n ? P(n[0], n[1], n[2]) : undefined });
        return self;
      },
      tri(p0, p1, p2, color, n) {
        b.tri(P(p0[0], p0[1], p0[2]), P(p1[0], p1[1], p1[2]), P(p2[0], p2[1], p2[2]), color, n ? P(n[0], n[1], n[2]) : undefined);
        return self;
      },
      profile(pts, l0, l1, color, caps = true) {
        const n = pts.length;
        let area = 0;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const q = pts[(i + 1) % n];
          area += p[0] * q[1] - q[0] * p[1];
        }
        const s = area > 0 ? 1 : -1;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const q = pts[(i + 1) % n];
          self.quad([p[0], p[1], l0], [q[0], q[1], l0], [q[0], q[1], l1], [p[0], p[1], l1], color, [(q[1] - p[1]) * s, -(q[0] - p[0]) * s, 0]);
        }
        if (caps) {
          for (let i = 1; i < n - 1; i++) {
            self.tri([pts[0][0], pts[0][1], l0], [pts[i][0], pts[i][1], l0], [pts[i + 1][0], pts[i + 1][1], l0], color, [0, 0, l0 < l1 ? -1 : 1]);
            self.tri([pts[0][0], pts[0][1], l1], [pts[i][0], pts[i][1], l1], [pts[i + 1][0], pts[i + 1][1], l1], color, [0, 0, l0 < l1 ? 1 : -1]);
          }
        }
        return self;
      },
      section(pts, a0, a1, color, caps = true) {
        const n = pts.length;
        let area = 0;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const q = pts[(i + 1) % n];
          area += p[0] * q[1] - q[0] * p[1];
        }
        const s = area > 0 ? 1 : -1;
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          const q = pts[(i + 1) % n];
          self.quad([a0, p[1], p[0]], [a0, q[1], q[0]], [a1, q[1], q[0]], [a1, p[1], p[0]], color, [0, -(q[0] - p[0]) * s, (q[1] - p[1]) * s]);
        }
        if (caps) {
          for (let i = 1; i < n - 1; i++) {
            self.tri([a0, pts[0][1], pts[0][0]], [a0, pts[i][1], pts[i][0]], [a0, pts[i + 1][1], pts[i + 1][0]], color, [a0 < a1 ? -1 : 1, 0, 0]);
            self.tri([a1, pts[0][1], pts[0][0]], [a1, pts[i][1], pts[i][0]], [a1, pts[i + 1][1], pts[i + 1][0]], color, [a0 < a1 ? 1 : -1, 0, 0]);
          }
        }
        return self;
      },
    };
    return self;
  }

  return { builder, pen, builders };
}
