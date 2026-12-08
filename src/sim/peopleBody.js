const TAU = Math.PI * 2;

export const RIG = {
  hipY: 0.89,
  kneeY: 0.48,
  ankleY: 0.07,
  hipX: 0.088,
  shoulderY: 1.37,
  elbowY: 1.1,
  beltY: 1.01,
  height: 1.703,
};

export const TYPE = { body: 0, thigh: 1, shin: 2, foot: 3, upperArm: 4, foreArm: 5, head: 6, hem: 7 };
export const SLOT = { skin: 0, top: 1, bottom: 2, legs: 3, shoe: 4, hair: 5, accA: 6, accB: 7, sleeve: 8, hem: 9 };
export const GROUP = { none: 0, backpack: 1, bag: 2, hat: 3, scarf: 4 };

function bakeShade(pos, normal, rig, index, solid) {
  const count = pos.length / 3;
  const tris = index.length / 3;
  const RAYS = 24;
  const REACH = 0.32;
  const dirs = [];
  for (let k = 0; k < RAYS; k++) {
    const u = (k + 0.5) / RAYS;
    const r = Math.sqrt(u);
    const phi = k * 2.399963;
    dirs.push(r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(1 - u));
  }
  const mid = new Float32Array(tris * 4);
  for (let t = 0; t < tris; t++) {
    const a = index[t * 3] * 3;
    const b = index[t * 3 + 1] * 3;
    const c = index[t * 3 + 2] * 3;
    const mx = (pos[a] + pos[b] + pos[c]) / 3;
    const my = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3;
    const mz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    mid[t * 4] = mx;
    mid[t * 4 + 1] = my;
    mid[t * 4 + 2] = mz;
    mid[t * 4 + 3] = Math.max(Math.hypot(pos[a] - mx, pos[a + 1] - my, pos[a + 2] - mz), Math.hypot(pos[b] - mx, pos[b + 1] - my, pos[b + 2] - mz), Math.hypot(pos[c] - mx, pos[c + 1] - my, pos[c + 2] - mz));
  }
  const shade = new Float32Array(count);
  const near = [];
  for (let i = 0; i < count; i++) {
    const nx = normal[i * 3];
    const ny = normal[i * 3 + 1];
    const nz = normal[i * 3 + 2];
    const px = pos[i * 3] + nx * 0.008;
    const py = pos[i * 3 + 1] + ny * 0.008;
    const pz = pos[i * 3 + 2] + nz * 0.008;
    const g = 0.7 + 0.3 * Math.min(1, Math.max(0, pos[i * 3 + 1] / 0.75));
    if (rig[i * 4] === TYPE.hem) {
      shade[i] = g * (1 - 0.12 * rig[i * 4 + 2]);
      continue;
    }
    near.length = 0;
    for (let t = 0; t < tris; t++) {
      if (!solid[t]) continue;
      if (Math.hypot(mid[t * 4] - px, mid[t * 4 + 1] - py, mid[t * 4 + 2] - pz) < REACH + mid[t * 4 + 3]) near.push(t);
    }
    let ux = ny;
    let uy = -nx;
    let uz = 0;
    if (Math.abs(nz) > 0.9) {
      ux = 0;
      uy = nz;
      uz = -ny;
    }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ny * uz - nz * uy;
    const vy = nz * ux - nx * uz;
    const vz = nx * uy - ny * ux;
    let blocked = 0;
    for (let k = 0; k < RAYS; k++) {
      const a = dirs[k * 3];
      const b = dirs[k * 3 + 1];
      const c = dirs[k * 3 + 2];
      const dx = ux * a + vx * b + nx * c;
      const dy = uy * a + vy * b + ny * c;
      const dz = uz * a + vz * b + nz * c;
      let hit = REACH;
      for (let j = 0; j < near.length; j++) {
        const t = near[j] * 3;
        const i0 = index[t] * 3;
        const i1 = index[t + 1] * 3;
        const i2 = index[t + 2] * 3;
        const e1x = pos[i1] - pos[i0];
        const e1y = pos[i1 + 1] - pos[i0 + 1];
        const e1z = pos[i1 + 2] - pos[i0 + 2];
        const e2x = pos[i2] - pos[i0];
        const e2y = pos[i2 + 1] - pos[i0 + 1];
        const e2z = pos[i2 + 2] - pos[i0 + 2];
        const hx = dy * e2z - dz * e2y;
        const hy = dz * e2x - dx * e2z;
        const hz = dx * e2y - dy * e2x;
        const det = e1x * hx + e1y * hy + e1z * hz;
        if (det > -1e-9 && det < 1e-9) continue;
        const inv = 1 / det;
        const sx = px - pos[i0];
        const sy = py - pos[i0 + 1];
        const sz = pz - pos[i0 + 2];
        const bu = (sx * hx + sy * hy + sz * hz) * inv;
        if (bu < 0 || bu > 1) continue;
        const qx = sy * e1z - sz * e1y;
        const qy = sz * e1x - sx * e1z;
        const qz = sx * e1y - sy * e1x;
        const bv = (dx * qx + dy * qy + dz * qz) * inv;
        if (bv < 0 || bu + bv > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (d > 0.003 && d < hit) hit = d;
      }
      blocked += 1 - hit / REACH;
    }
    shade[i] = g * (0.32 + 0.68 * (1 - blocked / RAYS));
  }
  return shade;
}

function createMesher() {
  const pos = [];
  const rig = [];
  const owner = [];
  const tris = [];
  const triOwner = [];
  const hollow = new Set();
  let current = 0;

  function vert(x, y, z, tag) {
    pos.push(x, y, z);
    rig.push(tag[0], tag[1], tag[2], tag[3]);
    owner.push(current);
    return owner.length - 1;
  }

  function tri(a, b, c) {
    tris.push(a, b, c);
    triOwner.push(current);
  }

  function ring(n, cx, cy, cz, rx, rz, tag, phase = 0) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * TAU;
      out.push(vert(cx + Math.cos(a) * rx, cy, cz + Math.sin(a) * rz, tag));
    }
    return out;
  }

  function band(lo, hi) {
    const n = lo.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(lo[i], hi[i], hi[j]);
      tri(lo[i], hi[j], lo[j]);
    }
  }

  function fan(r, centre) {
    const n = r.length;
    for (let i = 0; i < n; i++) tri(centre, r[i], r[(i + 1) % n]);
  }

  function box(x0, y0, z0, x1, y1, z1, tag, shape = {}) {
    const tx = shape.topX === undefined ? 1 : shape.topX;
    const fy = shape.frontY === undefined ? y1 : shape.frontY;
    const fx = shape.frontX === undefined ? 1 : shape.frontX;
    const cx = (x0 + x1) / 2;
    const hx = (x1 - x0) / 2;
    const v = [
      vert(cx - hx, y0, z0, tag), vert(cx + hx, y0, z0, tag), vert(cx + hx * fx, y0, z1, tag), vert(cx - hx * fx, y0, z1, tag),
      vert(cx - hx * tx, y1, z0, tag), vert(cx + hx * tx, y1, z0, tag), vert(cx + hx * tx * fx, fy, z1, tag), vert(cx - hx * tx * fx, fy, z1, tag),
    ];
    const quads = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    for (const q of quads) {
      tri(v[q[0]], v[q[1]], v[q[2]]);
      tri(v[q[0]], v[q[2]], v[q[3]]);
    }
  }

  function part(occluder = true) {
    current++;
    if (!occluder) hollow.add(current);
  }

  function finish() {
    const count = owner.length;
    const centroid = new Float64Array((current + 1) * 3);
    const members = new Float64Array(current + 1);
    for (let i = 0; i < count; i++) {
      const p = owner[i];
      centroid[p * 3] += pos[i * 3];
      centroid[p * 3 + 1] += pos[i * 3 + 1];
      centroid[p * 3 + 2] += pos[i * 3 + 2];
      members[p]++;
    }
    for (let p = 0; p <= current; p++) {
      if (members[p] === 0) continue;
      centroid[p * 3] /= members[p];
      centroid[p * 3 + 1] /= members[p];
      centroid[p * 3 + 2] /= members[p];
    }
    const sums = new Map();
    const keyOf = (i) => `${owner[i]}|${Math.round(pos[i * 3] * 4000)}|${Math.round(pos[i * 3 + 1] * 4000)}|${Math.round(pos[i * 3 + 2] * 4000)}`;
    const index = [];
    const solid = [];
    for (let t = 0; t < tris.length; t += 3) {
      let a = tris[t];
      let b = tris[t + 1];
      let c = tris[t + 2];
      const ax = pos[a * 3];
      const ay = pos[a * 3 + 1];
      const az = pos[a * 3 + 2];
      const e1x = pos[b * 3] - ax;
      const e1y = pos[b * 3 + 1] - ay;
      const e1z = pos[b * 3 + 2] - az;
      const e2x = pos[c * 3] - ax;
      const e2y = pos[c * 3 + 1] - ay;
      const e2z = pos[c * 3 + 2] - az;
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      if (nx * nx + ny * ny + nz * nz < 1e-16) continue;
      const p = triOwner[t / 3];
      const mx = (ax + pos[b * 3] + pos[c * 3]) / 3 - centroid[p * 3];
      const my = (ay + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3 - centroid[p * 3 + 1];
      const mz = (az + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3 - centroid[p * 3 + 2];
      if (nx * mx + ny * my + nz * mz < 0) {
        const s = b;
        b = c;
        c = s;
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      index.push(a, b, c);
      solid.push(!hollow.has(p));
      for (const i of [a, b, c]) {
        const k = keyOf(i);
        let s = sums.get(k);
        if (!s) {
          s = [0, 0, 0];
          sums.set(k, s);
        }
        s[0] += nx;
        s[1] += ny;
        s[2] += nz;
      }
    }
    const normal = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const s = sums.get(keyOf(i));
      if (!s) {
        normal[i * 3 + 1] = 1;
        continue;
      }
      const len = Math.hypot(s[0], s[1], s[2]) || 1;
      normal[i * 3] = s[0] / len;
      normal[i * 3 + 1] = s[1] / len;
      normal[i * 3 + 2] = s[2] / len;
    }
    return {
      position: new Float32Array(pos),
      normal,
      shade: bakeShade(pos, normal, rig, index, solid),
      rig: new Float32Array(rig),
      index: new Uint16Array(index),
      triangles: index.length / 3,
      vertices: count,
    };
  }

  return { vert, tri, ring, band, fan, box, part, finish };
}

function dome(m, centre, radii, tilt, angles, tagOf) {
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const at = (theta, phi) => {
    const s = Math.sin(theta);
    const c = Math.cos(theta);
    const u = s * Math.cos(phi);
    const v = s * Math.sin(phi);
    return [u, c * ct - v * st, -c * st - v * ct];
  };
  const pole = at(0, 0);
  const top = m.vert(centre[0] + pole[0] * radii[0], centre[1] + pole[1] * radii[1], centre[2] + pole[2] * radii[2], tagOf(pole, 0));
  let prev = null;
  angles.forEach((theta, k) => {
    const r = [];
    for (let i = 0; i < 8; i++) {
      const d = at(theta, (i / 8) * TAU + TAU / 16);
      r.push(m.vert(centre[0] + d[0] * radii[0], centre[1] + d[1] * radii[1], centre[2] + d[2] * radii[2], tagOf(d, k + 1)));
    }
    if (prev) m.band(r, prev);
    else m.fan(r, top);
    prev = r;
  });
}

export function buildBody() {
  const m = createMesher();
  const T = TYPE;
  const S = SLOT;
  const G = GROUP;
  const P8 = Math.PI / 8;

  m.part();
  const crotch = m.ring(8, 0, 0.78, 0, 0.085, 0.07, [T.body, S.bottom, 0, 0], P8);
  const hips = m.ring(8, 0, 0.9, -0.005, 0.178, 0.118, [T.body, S.bottom, 0, 0], P8);
  const beltA = m.ring(8, 0, RIG.beltY, 0, 0.16, 0.105, [T.body, S.bottom, 0.1, 0], P8);
  const beltB = m.ring(8, 0, RIG.beltY, 0, 0.16, 0.105, [T.body, S.top, 0.1, 0], P8);
  const chest = m.ring(8, 0, 1.27, 0.008, 0.182, 0.126, [T.body, S.top, 0.8, 0], P8);
  const shoulders = m.ring(8, 0, 1.392, 0, 0.184, 0.1, [T.body, S.top, 1, 0], P8);
  const neckBase = m.ring(8, 0, 1.452, 0, 0.072, 0.066, [T.body, S.top, 1, 0], P8);
  m.fan(crotch, m.vert(0, 0.765, 0, [T.body, S.bottom, 0, 0]));
  m.band(crotch, hips);
  m.band(hips, beltA);
  m.band(beltB, chest);
  m.band(chest, shoulders);
  m.band(shoulders, neckBase);

  m.part();
  m.band(m.ring(6, 0, 1.42, 0.005, 0.052, 0.052, [T.body, S.skin, 0.5, 0]), m.ring(6, 0, 1.51, 0.008, 0.052, 0.054, [T.body, S.skin, 0.5, 0]));

  m.part();
  {
    const c = [0, 1.578, 0.012];
    const r = [0.094, 0.128, 0.108];
    const tag = [T.head, S.skin, 0, 0];
    const top = m.vert(c[0], c[1] + r[1] - 0.012, c[2], tag);
    const bottom = m.vert(c[0], c[1] - r[1], c[2] + 0.012, tag);
    const taper = [0.88, 1, 0.95, 0.8];
    let prev = null;
    for (let k = 1; k <= 4; k++) {
      const theta = (k / 5) * Math.PI;
      const s = Math.sin(theta) * taper[k - 1];
      const ringK = m.ring(8, c[0], c[1] + Math.cos(theta) * r[1], c[2] + (k > 2 ? 0.006 : 0), r[0] * s, r[2] * s, tag, P8);
      if (prev) m.band(ringK, prev);
      else m.fan(ringK, top);
      prev = ringK;
    }
    m.fan(prev, bottom);
  }

  m.part();
  dome(m, [0, 1.582, 0.008], [0.105, 0.1415, 0.1196], 0.61, [0.66, 1.26, 1.75], (d, k) => {
    const back = Math.max(0, Math.min(1, -d[2] * 1.3));
    const side = d[2] > 0.3 ? 0 : 0.35 * Math.abs(d[0]);
    const w = Math.max(back, side);
    return [T.head, S.hair, k === 3 ? w : k === 2 ? w * 0.25 : 0, 0];
  });

  m.part(false);
  dome(m, [0, 1.586, 0.008], [0.1155, 0.1557, 0.1316], 0.21, [0.78, 1.47], () => [T.head, S.accB, 0, G.hat]);

  m.part(false);
  {
    const tag = [T.body, S.accB, 0.9, G.scarf];
    const a = m.ring(6, 0, 1.38, 0.012, 0.108, 0.094, tag);
    const b = m.ring(6, 0, 1.435, 0.012, 0.132, 0.116, tag);
    const c = m.ring(6, 0, 1.49, 0.012, 0.102, 0.094, tag);
    m.band(a, b);
    m.band(b, c);
  }
  m.part(false);
  m.box(0.028, 1.12, 0.112, 0.103, 1.39, 0.142, [T.body, S.accB, 0.8, G.scarf]);

  for (const s of [1, -1]) {
    m.part();
    const upper = [T.upperArm, S.top, 0, 0];
    const cap = m.vert(s * 0.188, 1.398, 0, upper);
    const crown = m.ring(5, s * 0.191, 1.389, 0, 0.04, 0.045, upper);
    const sh = m.ring(5, s * 0.192, RIG.shoulderY, 0, 0.056, 0.062, upper);
    const el = m.ring(5, s * 0.205, RIG.elbowY, 0, 0.048, 0.05, upper);
    const elB = m.ring(5, s * 0.205, RIG.elbowY, 0, 0.048, 0.05, [T.upperArm, S.sleeve, 0, 0]);
    const wr = m.ring(5, s * 0.212, 0.86, 0, 0.04, 0.04, [T.foreArm, S.sleeve, 0, 0]);
    m.fan(crown, cap);
    m.band(sh, crown);
    m.band(el, sh);
    m.band(wr, elB);
    m.part();
    const hand = [T.foreArm, S.skin, 0, 0];
    const h1 = m.ring(5, s * 0.213, 0.85, 0, 0.03, 0.04, hand);
    const h2 = m.ring(5, s * 0.215, 0.79, 0.005, 0.033, 0.047, hand);
    m.band(h2, h1);
    m.fan(h2, m.vert(s * 0.215, 0.727, 0.01, hand));
  }

  for (const s of [1, -1]) {
    m.part();
    const thigh = [T.thigh, S.legs, 0, 0];
    const hip = m.ring(6, s * RIG.hipX, 0.905, 0, 0.08, 0.09, thigh);
    const knee = m.ring(6, s * RIG.hipX, RIG.kneeY, 0, 0.06, 0.064, thigh);
    const ankle = m.ring(6, s * RIG.hipX, 0.085, -0.005, 0.047, 0.05, [T.shin, S.legs, 0, 0]);
    m.band(knee, hip);
    m.band(ankle, knee);
    m.part();
    m.box(s * RIG.hipX - 0.051, 0, -0.078, s * RIG.hipX + 0.051, 0.105, 0.18, [T.foot, S.shoe, 0, 0], { frontY: 0.05, frontX: 0.85 });
  }

  m.part(false);
  {
    const top = m.ring(8, 0, RIG.beltY, 0, 0.165, 0.109, [T.hem, S.hem, 0, 0], P8);
    const mid = m.ring(8, 0, RIG.beltY - 0.3, 0, 0.165, 0.109, [T.hem, S.hem, 0.5, 0], P8);
    const low = m.ring(8, 0, RIG.beltY - 0.6, 0, 0.165, 0.109, [T.hem, S.hem, 1, 0], P8);
    m.band(mid, top);
    m.band(low, mid);
  }

  m.part(false);
  m.box(-0.125, 1.06, -0.245, 0.125, 1.385, -0.1, [T.body, S.accA, 0.85, G.backpack], { topX: 0.84 });

  m.part(false);
  m.box(-0.255, 0.47, -0.13, -0.175, 0.712, 0.15, [T.foreArm, S.accA, 0, G.bag], { topX: 0.7 });

  return m.finish();
}
