import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { BLOCK, GATES } from '../config.js';
import { CASE, DARK, STEEL, STEEL_DARK, hdr } from './fitoutKit.js';

const OPEN = 0.25;
const HOLD = 0.9;
const CLOSE = 0.35;
const LEAF_Y = 0.57;
const LEAF = 0.262;

export function buildGates(ctx, kit, art, group) {
  const { mat, palette } = ctx;
  const lanes = [];
  const byGate = {};
  const green = hdr(palette.TONE.signalGreen, 3.2);
  const red = hdr(palette.TONE.signalRed, 2.6);
  let events = 0;

  for (const id of Object.keys(GATES)) {
    const G = GATES[id];
    const swap = G.axis === 'z';
    const w = kit.wing('concourse', swap);
    const y0 = G.y;
    const at = G.at;
    const half = G.passage / 2;
    const pitch = G.lanes[1] - G.lanes[0];
    const wid = pitch - G.passage;
    const len = G.length;
    const cabs = [G.lanes[0] - pitch / 2];
    for (const c of G.lanes) cabs.push(c + pitch / 2);

    for (const c of cabs) {
      w.box('paint', at, y0 + 0.05, c, len - 0.1, 0.1, wid - 0.1, CASE);
      w.box('paint', at, y0 + 0.52, c, len, 0.84, wid - 0.04, 0xb7c0c7);
      w.box('paint', at, y0 + 0.96, c, len + 0.02, 0.04, wid, DARK);
      w.box('paint', at, y0 + 0.52, c, 0.3, 0.84, wid, 0x39424b);
      for (const e of [-1, 1]) w.box('steel', at + e * 0.52, y0 + 0.3, c, 0.36, 0.03, wid - 0.02, STEEL);
      for (const e of [-1, 1]) w.box('paint', at + e * (len / 2 - 0.02), y0 + 0.74, c, 0.05, 0.2, wid - 0.02, CASE);
    }

    const cLow = cabs[0] - wid / 2;
    const cHigh = cabs[cabs.length - 1] + wid / 2;
    for (const [c0, c1] of [[G.span[0], cLow], [cHigh, BLOCK.over]]) {
      w.span('paint', at - 0.05, y0, c0, at + 0.05, y0 + 0.1, c1, CASE);
      w.span('paint', at - 0.035, y0 + 0.1, c0, at + 0.035, y0 + 0.5, c1, 0xb7c0c7);
      w.span('glass', at - 0.008, y0 + 0.5, c0, at + 0.008, y0 + 1.04, c1);
      w.span('steel', at - 0.03, y0 + 1.04, c0, at + 0.03, y0 + 1.09, c1, STEEL);
    }
    w.box('steel', at, y0 + 0.57, BLOCK.half - 0.12, 0.05, 0.94, 0.05, STEEL_DARK);

    byGate[id] = [];
    G.lanes.forEach((c, i) => {
      const dir = G.inbound.includes(i) ? 1 : -1;
      const aIn = at - dir * (len / 2);
      const aOut = at + dir * (len / 2);
      for (const side of [-1, 1]) {
        const ci = c + side * (half + 0.075);
        w.face(art.slots.go, aIn - dir * 0.009, y0 + 0.74, ci, -dir, 0, 0.11, 0.11, 3.2);
        w.face(art.slots.stop, aOut + dir * 0.009, y0 + 0.74, ci, dir, 0, 0.11, 0.11, 2.8);
        w.lamp(aIn + dir * 0.16, y0 + 0.984, ci, 0.12, 0.012, 0.05, green);
        w.lamp(aOut - dir * 0.16, y0 + 0.984, ci, 0.12, 0.012, 0.05, red);
      }
      const L = { gate: id, lane: i, swap, c, at, y0, dir, half, start: -1e9, hold: -1e9, sign: dir, shown: -1, demo: null };
      byGate[id].push(L);
      lanes.push(L);
    });
  }

  const leafGeo = new BoxGeometry(LEAF, 0.7, 0.022);
  leafGeo.translate(LEAF / 2 + 0.004, 0, 0);
  const leaves = new InstancedMesh(leafGeo, mat.glass('concourse', { color: 0xe6f3fa, opacity: 0.78, roughness: 0.3, emissive: 0x3d7088, emissiveIntensity: 0.9 }), lanes.length * 2);
  leaves.name = 'fitout-gate-leaves';
  leaves.instanceMatrix.setUsage(DynamicDrawUsage);
  leaves.frustumCulled = false;
  leaves.renderOrder = 3;
  const strips = new InstancedMesh(new BoxGeometry(1, 1, 1), mat.glow({ color: 0xffffff }), lanes.length * 2);
  strips.name = 'fitout-gate-strips';
  strips.frustumCulled = false;
  group.add(leaves, strips);

  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3(1, 1, 1);
  const up = new Vector3(0, 1, 0);
  const idle = new Color().setRGB(0.08, 0.34, 0.42);
  const pass = hdr(palette.TONE.signalGreen, 3.4);
  const col = new Color();

  lanes.forEach((L, k) => {
    for (let j = 0; j < 2; j++) {
      const c = L.c + (j === 0 ? -1 : 1) * (L.half + 0.035);
      if (L.swap) {
        p.set(c, L.y0 + 0.984, L.at);
        s.set(0.03, 0.012, 1.0);
      } else {
        p.set(L.at, L.y0 + 0.984, c);
        s.set(1.0, 0.012, 0.03);
      }
      q.identity();
      m.compose(p, q, s);
      strips.setMatrixAt(k * 2 + j, m);
      strips.setColorAt(k * 2 + j, idle);
    }
  });
  s.set(1, 1, 1);

  function linear(L, t) {
    const rise = Math.min(1, Math.max(0, (t - L.start) / OPEN));
    const fall = t > L.hold ? Math.max(0, 1 - (t - L.hold) / CLOSE) : 1;
    return Math.min(rise, fall);
  }

  function place(L, k, v) {
    const e = v * v * (3 - 2 * v);
    const th = (e * Math.PI) / 2;
    for (let j = 0; j < 2; j++) {
      const side = j === 0 ? -1 : 1;
      const hinge = L.c + side * L.half;
      const da = Math.sin(th) * L.sign;
      const dc = -side * Math.cos(th);
      const dx = L.swap ? dc : da;
      const dz = L.swap ? da : dc;
      q.setFromAxisAngle(up, Math.atan2(-dz, dx));
      if (L.swap) p.set(hinge, L.y0 + LEAF_Y, L.at);
      else p.set(L.at, L.y0 + LEAF_Y, hinge);
      m.compose(p, q, s);
      leaves.setMatrixAt(k * 2 + j, m);
      strips.setColorAt(k * 2 + j, col.copy(idle).lerp(pass, e));
    }
  }

  ctx.on('gate', (ev) => {
    const list = ev && byGate[ev.gate];
    const L = list && list[ev.lane];
    if (!L) return;
    const t = Number.isFinite(ev.t) ? ev.t : ctx.time.t;
    const v = linear(L, t);
    if (v < 0.05) L.sign = ev.dir === 'out' ? -1 : ev.dir === 'in' ? 1 : L.dir;
    L.start = t - v * OPEN;
    L.hold = L.start + OPEN + HOLD;
    events++;
  });

  function frame(t) {
    let moved = false;
    for (let k = 0; k < lanes.length; k++) {
      const L = lanes[k];
      const v = linear(L, t);
      if (v === L.shown) continue;
      L.shown = v;
      place(L, k, v);
      moved = true;
    }
    if (moved) {
      leaves.instanceMatrix.needsUpdate = true;
      strips.instanceColor.needsUpdate = true;
    }
  }

  function demo(t) {
    lanes.forEach((L, k) => {
      const period = 3 + (k % 4) * 0.5;
      const phase = Math.floor((t + k * 0.37) / period);
      if (phase === L.demo) return;
      L.demo = phase;
      ctx.emit('gate', { gate: L.gate, lane: L.lane, dir: L.dir > 0 ? 'in' : 'out', t });
    });
  }

  frame(0);
  strips.instanceMatrix.needsUpdate = true;

  return {
    frame,
    demo,
    stats() {
      let open = 0;
      for (const L of lanes) if (L.shown > 0) open++;
      return { events, open };
    },
  };
}
