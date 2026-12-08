import { COS_S, ESC, ESCALATORS, SIN_S, SLOPE } from '../config.js';

function mod(a, n) {
  return ((a % n) + n) % n;
}

export function buildEscalator(e) {
  const p = ESC.pitch;
  const v = ESC.speed;
  const R1 = ESC.kneeTop;
  const R2 = ESC.kneeBottom;
  const tail = ESC.tail;
  const t1 = R1 * Math.tan(SLOPE / 2);
  const t2 = R2 * Math.tan(SLOPE / 2);
  const incline = e.rise / SIN_S;
  const straight = incline - t1 - t2;
  const arc1 = R1 * SLOPE;
  const arc2 = R2 * SLOPE;
  const raw = ESC.flat - t1 + arc1 + straight + arc2 + ESC.flat - t2;
  const M = Math.ceil(raw / p - 1e-9);
  const pad = (M * p - raw) / 2;
  const f1 = ESC.flat - t1 + pad;
  const f2 = ESC.flat - t2 + pad;
  const Lv = M * p;
  const N = Math.ceil((2 * Lv + 4 * tail + 2 * Math.PI * ESC.sprocket) / p - 1e-9);
  const r = (N * p - 2 * Lv - 4 * tail) / (2 * Math.PI);
  const L = N * p;
  const D = 2 * r;
  const hStart = -(t1 + f1);
  const hEnd = e.run + t2 + f2;
  const s1 = f1;
  const s2 = s1 + arc1;
  const s3 = s2 + straight;
  const s4 = s3 + arc2;
  const b1 = Lv + tail;
  const b2 = b1 + Math.PI * r;
  const q1 = b2 + tail + f2;
  const q2 = q1 + (R2 + D) * SLOPE;
  const q3 = q2 + straight;
  const q4 = q3 + (R1 - D) * SLOPE;
  const b3 = q4 + f1 + tail;
  const b4 = L - tail;
  const dirSign = e.dir === 'down' ? 1 : -1;

  function visible(u, out) {
    let h;
    let y;
    let ang;
    if (u < s1) {
      h = hStart + u;
      y = e.topY;
      ang = 0;
    } else if (u < s2) {
      ang = (u - s1) / R1;
      h = -t1 + R1 * Math.sin(ang);
      y = e.topY - R1 + R1 * Math.cos(ang);
    } else if (u < s3) {
      const w = u - s2;
      h = -t1 + R1 * SIN_S + w * COS_S;
      y = e.topY - R1 + R1 * COS_S - w * SIN_S;
      ang = SLOPE;
    } else if (u < s4) {
      ang = SLOPE - (u - s3) / R2;
      h = e.run + t2 - R2 * Math.sin(ang);
      y = e.botY + R2 - R2 * Math.cos(ang);
    } else {
      h = e.run + t2 + (u - s4);
      y = e.botY;
      ang = 0;
    }
    out.h = h;
    out.y = y;
    out.ang = ang;
    return out;
  }

  function local(u, out) {
    let w = u % L;
    if (w < 0) w += L;
    if (w < Lv) {
      visible(w, out);
      out.visible = true;
      out.turn = 0;
      return out;
    }
    out.visible = false;
    out.ang = 0;
    out.turn = Math.PI;
    if (w < b1) {
      out.h = hEnd + (w - Lv);
      out.y = e.botY;
      out.turn = 0;
    } else if (w < b2) {
      const a = (w - b1) / r;
      out.h = hEnd + tail + r * Math.sin(a);
      out.y = e.botY - r + r * Math.cos(a);
      out.turn = a;
    } else if (w < q1) {
      out.h = hEnd + tail - (w - b2);
      out.y = e.botY - D;
    } else if (w < q2) {
      const a = (w - q1) / (R2 + D);
      out.h = e.run + t2 - (R2 + D) * Math.sin(a);
      out.y = e.botY + R2 - (R2 + D) * Math.cos(a);
      out.ang = a;
    } else if (w < q3) {
      const k = straight - (w - q2);
      out.h = -t1 + (R1 - D) * SIN_S + k * COS_S;
      out.y = e.topY - R1 + (R1 - D) * COS_S - k * SIN_S;
      out.ang = SLOPE;
    } else if (w < q4) {
      const a = SLOPE - (w - q3) / (R1 - D);
      out.h = -t1 + (R1 - D) * Math.sin(a);
      out.y = e.topY - R1 + (R1 - D) * Math.cos(a);
      out.ang = a;
    } else if (w < b3) {
      out.h = -t1 - (w - q4);
      out.y = e.topY - D;
    } else if (w < b4) {
      const a = (w - b3) / r;
      out.h = hStart - tail - r * Math.sin(a);
      out.y = e.topY - r - r * Math.cos(a);
      out.turn = Math.PI + a;
    } else {
      out.h = hStart - (L - w);
      out.y = e.topY;
      out.turn = 0;
    }
    return out;
  }

  function world(u, out = { x: 0, y: 0, z: 0, ang: 0, visible: true, turn: 0, h: 0 }) {
    local(u, out);
    const a = e.topA + e.sign * out.h;
    if (e.axis === 'x') {
      out.x = a;
      out.z = e.lane;
    } else {
      out.x = e.lane;
      out.z = a;
    }
    return out;
  }

  function alongPoint(h, y, out = { x: 0, y: 0, z: 0 }) {
    const a = e.topA + e.sign * h;
    out.y = y;
    if (e.axis === 'x') {
      out.x = a;
      out.z = e.lane;
    } else {
      out.x = e.lane;
      out.z = a;
    }
    return out;
  }

  const period = p / v;
  const rideTime = (Lv - p) / v;
  const entryH = e.dir === 'down' ? hStart : hEnd;
  const exitH = e.dir === 'down' ? hEnd : hStart;
  const entryY = e.dir === 'down' ? e.topY : e.botY;
  const exitY = e.dir === 'down' ? e.botY : e.topY;
  const outward = e.dir === 'down' ? -1 : 1;

  return {
    spec: e,
    id: e.id,
    p,
    v,
    L,
    Lv,
    N,
    M,
    r,
    D,
    hStart,
    hEnd,
    dirSign,
    period,
    rideTime,
    visible,
    local,
    world,
    alongPoint,
    heading: [e.axis === 'x' ? e.sign * dirSign : 0, e.axis === 'z' ? e.sign * dirSign : 0],
    stepU(k, t) {
      return mod((k + 0.5) * p + dirSign * v * t, L);
    },
    boardTime(t) {
      return Math.ceil(t / period - 1e-9) * period;
    },
    riderU(tBoard, t) {
      const d = v * (t - tBoard);
      return e.dir === 'down' ? p / 2 + d : Lv - p / 2 - d;
    },
    entry: alongPoint(entryH, entryY),
    exit: alongPoint(exitH, exitY),
    approach: alongPoint(entryH + outward * (ESC.plate + 0.5), entryY),
    leave: alongPoint(exitH - outward * (ESC.plate + 0.5), exitY),
  };
}

export const ESCALATOR_PATHS = Object.fromEntries(ESCALATORS.map((e) => [e.id, buildEscalator(e)]));
