import { BANKS, CROSSWALKS, DOORS, GATES, LINES, PEOPLE, T, TRAIN, bankY, groundY, kerbAt, walkY } from '../config.js';
import { LEVEL_Y, LEVEL_ZONE } from './navGraph.js';
import { DOOR_SPOTS, SLOTS, SLOTS_END, STEPS } from './crowdPlan.js';

const TAU = Math.PI * 2;
const GAIT = TAU / 1.45;
const GRID = 66;
const GAP = 0.56;
const LINE_IDS = ['l1', 'l2'];
const M = { HOLD: 0, DWAIT: 1, WALK: 2, XWAIT: 3, CROSS: 4, EHOLD: 5, EENTER: 6, ERIDE: 7, EEXIT: 8, GWAIT: 9, GO: 10, PAUSE: 11, PWAIT: 12, BOARD: 13, ABOARD: 14, AWAIT: 15, ALIGHT: 16 };
const STATE = [8, 1, 0, 1, 0, 3, 3, 4, 4, 3, 0, 7, 6, 5, 5, 5, 5];
const KOUT = [
  [0.42, 0.5, 0],
  [1.14, 0.5, 0],
  [-0.3, 0.5, 0],
  [0.78, 1.25, 1],
  [0.06, 1.25, 1],
  [-1.02, 0.5, 0],
  [1.86, 0.5, 0],
  [1.5, 1.25, 1],
];
const KIN = [
  [0.42, 0.5, 0],
  [-0.3, 0.5, 0],
  [-1.02, 0.5, 0],
  [-0.66, 1.25, 1],
  [-1.74, 0.5, 0],
  [-1.38, 1.25, 1],
  [0.06, 1.25, 1],
];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function createSim(ctx, plan, D) {
  const tt = ctx.timetable;
  const hash2 = ctx.hash.hash2;
  const P = [];
  const head = new Int16Array(6 * GRID * GRID).fill(-1);
  const link = new Int16Array(PEOPLE.max + 64);
  const used = new Int32Array(PEOPLE.max + 64);
  const spot = { x: 0, y: 0, z: 0, ang: 0, visible: true, turn: 0, h: 0 };
  let usedN = 0;
  let serial = 0;
  let stepIndex = 0;
  let firstStep = -1;
  let sig = tt.signalAt(0);
  let traffic;
  let unstuck = 0;
  let squeezed = 0;
  let dropped = 0;
  let sn = 0;
  let now = 0;
  let lateSum = 0;
  let lateN = 0;
  let lateMax = 0;
  const kerbWait = [];
  const standers = [];
  const kq = { kx: 0, kz: 0, fx: 0, fz: 0, hx: 0, hz: 0, k: 0 };
  const nbx = new Float32Array(8);
  const nbz = new Float32Array(8);

  const doors = {};
  for (const d of DOORS) doors[d.id] = { in: 0, out: 0 };
  const escs = {};
  for (const id in ctx.escalators) escs[id] = { last: -1e9, inbound: 0 };
  const lanes = {};
  for (const id in GATES) lanes[id] = GATES[id].lanes.map(() => ({ who: null, next: 0 }));
  const onXw = {};
  for (const cw of CROSSWALKS) onXw[cw.id] = [];

  function pt(L, along, lateral) {
    return L.axis === 'x' ? [along, lateral] : [lateral, along];
  }

  const rail = {};
  for (const id of LINE_IDS) {
    const L = LINES[id];
    rail[id] = {
      L,
      win: tt.doorWindow(id),
      was: null,
      live: null,
      level: id === 'l1' ? 2 : 3,
      face: L.axis === 'x' ? Math.PI : -Math.PI / 2,
      inFace: L.axis === 'x' ? 0 : Math.PI / 2,
      doors: TRAIN.doorOffsets.map((off, d) => {
        const list = id === 'l1' && d === 5 ? SLOTS_END : SLOTS;
        return {
          spots: list.map(([da, row]) => pt(L, L.stop + off + da, L.platEdge + 1.15 + 0.6 * row)),
          who: list.map(() => null),
        };
      }),
    };
  }

  function fresh(n, pop, whole) {
    return {
      window: n,
      full: false,
      whole,
      valid: false,
      spawned: { door: 0, train: 0 },
      despawned: { door: 0, train: 0 },
      boarded: { l1: 0, l2: 0 },
      alighted: { l1: 0, l2: 0 },
      perStop: [],
      missed: 0,
      visibleSpawns: 0,
      inFlightAtSeam: 0,
      population: { start: pop, end: pop, min: pop, max: pop },
    };
  }

  let cur = fresh(0, 0, false);
  let last = null;

  function make(src, x, z) {
    const items = src.items || null;
    const tail = items ? items[items.length - 1] : null;
    return {
      id: serial++,
      seed: src.seed,
      speed: src.speed || PEOPLE.speed,
      frac: src.frac || 0.5,
      items,
      ii: 0,
      mode: M.WALK,
      x,
      z,
      px: x,
      pz: z,
      vx: 0,
      vz: 0,
      v: 0,
      ux: 0,
      uz: 1,
      heading: 0,
      face: 0,
      gait: (src.seed % 628) / 100,
      pose: 0,
      tx: x,
      tz: z,
      lx: 0,
      lz: 1,
      cap: PEOPLE.speed,
      near: 0.08,
      slow: false,
      follow: true,
      sep: false,
      jam: false,
      edge: null,
      hl: -1,
      yk: 0,
      t0: 0,
      tb: 0,
      hold: 0,
      sx: 0,
      sz: 0,
      esc: null,
      xe: null,
      kx: 0,
      kz: 0,
      fx: 0,
      fz: 0,
      xk: 0,
      hx: 0,
      hz: 0,
      xo: false,
      xw: false,
      xr: 0,
      xt: src.xt || null,
      xn: 0,
      pq: src.pt || null,
      pn: 0,
      pt: 0,
      pd: 0,
      qx: x,
      qz: z,
      np: 0,
      dk: 0,
      du: -9,
      st: false,
      rush: false,
      quit: false,
      dodge: 0,
      door: null,
      lane: null,
      claim: null,
      line: null,
      goal: tail && tail.type === 'plat' ? tail.line : null,
      due: -1,
      sv: null,
      di: 0,
      slot: -1,
      after: 0,
      path: null,
      pi: 0,
      jit: 0,
      stuck: 0,
      ghost: 0,
      dead: false,
    };
  }

  function dueAt(src, t) {
    return src.dueStop === undefined ? -1 : t + tt.mod(src.dueStop - t, T);
  }

  function target(w, x, z) {
    w.tx = x;
    w.tz = z;
    const dx = x - w.x;
    const dz = z - w.z;
    const d = Math.hypot(dx, dz);
    w.pt = now;
    w.pd = d;
    w.qx = w.x;
    w.qz = w.z;
    w.np = 0;
    if (d > 1e-4) {
      w.lx = dx / d;
      w.lz = dz / d;
    } else {
      w.lx = w.ux;
      w.lz = w.uz;
    }
  }

  function free(w, x, z, slow) {
    w.edge = null;
    w.follow = true;
    w.sep = false;
    w.slow = slow;
    w.near = 0.07;
    w.cap = w.speed;
    target(w, x, z);
  }

  function lateral(w, e) {
    if (e.hw < 0.05) return 0;
    if (e.two) return w.frac * e.hw;
    return ((w.frac - 0.575) / 0.325) * e.hw * 0.85;
  }

  function inner(e) {
    const cw = e.xw;
    return cw.along === 'x' ? e.dx * cw.at < 0 : e.dz * cw.at > 0;
  }

  function kpos(e, xl, back, frac) {
    const cw = e.xw;
    const fl = frac * 1.25;
    if (cw.along === 'x') {
      const c = cw.at + xl * e.dx;
      const k = kerbAt(Math.abs(c));
      const f = cw.at + fl * e.dx;
      kq.kx = -e.dx * (k + back);
      kq.kz = c;
      kq.fx = e.dx * (kerbAt(Math.abs(f)) + 0.5);
      kq.fz = f;
      kq.hx = -e.dx * 2.8;
      kq.hz = f;
      kq.k = k;
    } else {
      const c = cw.at - xl * e.dz;
      const k = kerbAt(Math.abs(c));
      const f = cw.at - fl * e.dz;
      kq.kx = c;
      kq.kz = -e.dz * (k + back);
      kq.fx = f;
      kq.fz = e.dz * (kerbAt(Math.abs(f)) + 0.5);
      kq.hx = f;
      kq.hz = -e.dz * 2.8;
      kq.k = k;
    }
  }

  function kerb(w, e) {
    kpos(e, w.frac * 1.2, 0.5, w.frac);
    w.kx = kq.kx;
    w.kz = kq.kz;
    w.fx = kq.fx;
    w.fz = kq.fz;
    w.hx = kq.hx;
    w.hz = kq.hz;
    w.xk = kq.k;
    w.xr = 0;
    w.xo = false;
  }

  function claimKerb(w, e) {
    const half = sig[e.xw.walk] !== 'dont';
    const list = inner(e) ? KIN : KOUT;
    const alongX = e.xw.along === 'x';
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (half && s[0] < 0) continue;
      kpos(e, s[0] + (hash2(w.seed, 31, i) - 0.5) * 0.14, s[1] + (hash2(w.seed, 37, i) - 0.5) * 0.2, w.frac);
      const deep = alongX ? kq.kx : kq.kz;
      if (deep > 8.75 || deep < -8.75) continue;
      let ok = true;
      for (let j = 0; j < kerbWait.length; j++) {
        const o = kerbWait[j];
        const dx = o.kx - kq.kx;
        const dz = o.kz - kq.kz;
        if (dx * dx + dz * dz < 0.2) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      w.kx = kq.kx;
      w.kz = kq.kz;
      w.fx = kq.fx;
      w.fz = kq.fz;
      w.hx = kq.hx;
      w.hz = kq.hz;
      w.xk = kq.k;
      w.xr = s[2];
      w.xw = true;
      kerbWait.push(w);
      target(w, w.kx, w.kz);
      w.near = 0.08;
      return;
    }
    if (list === KIN && !w.xo) {
      w.xo = true;
      kpos(e, 0.1 + w.frac * 0.45, 0.5, w.frac);
      w.kx = kq.kx;
      w.kz = kq.kz;
      w.xk = kq.k;
      target(w, w.kx, w.kz);
      w.near = 0.08;
    }
  }

  function waitAt(w, e) {
    w.xe = e;
    w.mode = M.XWAIT;
    w.t0 = 0;
    w.face = Math.atan2(e.dx, e.dz) + (hash2(w.seed, 41, w.ii) - 0.5) * 0.5;
    if (w.xw && Math.hypot(w.kx - w.x, w.kz - w.z) < 0.15) return;
    const cw = e.xw;
    const alongX = cw.along === 'x';
    const xl = alongX ? (w.z - cw.at) * e.dx : -(w.x - cw.at) * e.dz;
    kpos(e, xl, 0.5, w.frac);
    const pos = alongX ? -e.dx * w.x : -e.dz * w.z;
    const row = Math.round((pos - kq.k - 0.5) / 0.65);
    w.xr = row < 0 ? 0 : row > 4 ? 4 : row;
    w.fx = kq.fx;
    w.fz = kq.fz;
    w.hx = kq.hx;
    w.hz = kq.hz;
    w.xk = kq.k;
    w.kx = w.x;
    w.kz = w.z;
    if (!w.xw) {
      w.xw = true;
      kerbWait.push(w);
    }
  }

  function aim(w, e, nxt) {
    const nx = -e.dz;
    const nz = e.dx;
    const l = lateral(w, e);
    let x = e.bx + nx * l;
    let z = e.bz + nz * l;
    let tight = e.hw < 0.3;
    w.slow = false;
    if (nxt.type === 'crosswalk') {
      kerb(w, nxt);
      x = w.kx;
      z = w.kz;
    } else if (nxt.len !== undefined) {
      const ln = lateral(w, nxt);
      const c = e.dx * nxt.dx + e.dz * nxt.dz;
      const s = e.dx * nxt.dz - e.dz * nxt.dx;
      const mx = -nxt.dz;
      const mz = nxt.dx;
      if (s > 0.5 || s < -0.5) {
        const q = 1 - c * c;
        const a = (l - c * ln) / q;
        const b = (ln - c * l) / q;
        x = e.bx + nx * a + mx * b;
        z = e.bz + nz * a + mz * b;
      } else if (c > 0) {
        const m = Math.min(e.hw, nxt.hw);
        const lc = ln > m ? m : ln < -m ? -m : ln;
        x = e.bx + mx * lc;
        z = e.bz + mz * lc;
      }
      if (nxt.hw < 0.3) tight = true;
      if (nxt.type === 'escalator' || nxt.type === 'gate') w.slow = true;
    } else {
      tight = true;
      if (nxt.type === 'pause' && !nxt.spot) {
        w.slow = true;
        if (!e.door) {
          const back = hash2(w.seed, 53, w.ii) * Math.min(2.5, e.len * 0.6);
          const sl = e.hw > 0.5 ? e.hw - 0.2 : l;
          x = e.bx + nx * sl - e.dx * back;
          z = e.bz + nz * sl - e.dz * back;
        }
      }
    }
    w.near = tight ? 0.08 : 0.3;
    target(w, x, z);
  }

  function enter(w, e) {
    w.edge = e;
    w.hl = e.hl;
    w.yk = e.type === 'stairs' ? e.hl : e.level;
    w.cap = e.type === 'stairs' ? Math.min(w.speed, PEOPLE.stairSpeed) : e.type === 'gate' ? Math.min(w.speed, 1.2) : w.speed;
    if (w.xt && w.xn < w.xt.length && e.type === 'walk' && e.level === 0) {
      let rem = e.len;
      for (let k = w.ii + 1; k < w.items.length; k++) {
        const it = w.items[k];
        if (it.type === 'crosswalk') {
          const late = tt.mod(now + rem / w.speed - w.xt[w.xn] + T / 2, T) - T / 2;
          if (late > 0.5) w.cap = w.speed * (late > 3 ? 1.24 : 1 + 0.08 * late);
          break;
        }
        if (it.type !== 'walk') break;
        rem += it.len;
      }
    }
    w.follow = e.type !== 'vestibule' && e.type !== 'gate';
    w.sep = e.hw > 0.3;
    aim(w, e, w.items[w.ii + 1]);
    w.mode = M.WALK;
  }

  function edge(w, e) {
    if (e.door) {
      const d = doors[e.door.id];
      if (e.approach) {
        w.door = d;
        if (d.out > 0) {
          w.mode = M.DWAIT;
          return;
        }
        d.in++;
      } else if (e.type === 'vestibule' && !e.inward) {
        w.door = d;
        if (d.in > 0) {
          w.mode = M.HOLD;
          w.hl = -1;
          return;
        }
        d.out++;
      }
    }
    if (e.hold) {
      const st = escs[w.items[w.ii + 1].esc.id];
      if (st.inbound > 0) {
        w.mode = M.EHOLD;
        return;
      }
      st.inbound = 1;
      w.claim = st;
    }
    enter(w, e);
  }

  function blockedBy(id, a, b) {
    if (!traffic) return false;
    try {
      return a < b ? traffic.blocked(id, a, b) : traffic.blocked(id, b, a);
    } catch (err) {
      traffic = null;
      return false;
    }
  }

  function mayCross(w, e, t) {
    const cw = e.xw;
    const s = sig[cw.walk];
    if (s === 'dont') return false;
    if (s === 'flash' && tt.crossingLeft(cw.road, t) < (1.6 * w.xk) / w.speed) return false;
    if (w.xt && w.xn < w.xt.length && tt.mod(t - w.xt[w.xn] + T / 2, T) - T / 2 < -2.5) return false;
    const dir = cw.along === 'x' ? e.dx : e.dz;
    return !blockedBy(cw.id, -dir * w.xk, -dir * (w.xk - 4.6));
  }

  function startCross(w, e) {
    if (w.xw) {
      w.xw = false;
      const i = kerbWait.indexOf(w);
      if (i >= 0) kerbWait.splice(i, 1);
    }
    if (w.xt && w.xn < w.xt.length) {
      const late = tt.mod(now - w.xt[w.xn] + T / 2, T) - T / 2;
      lateSum += late;
      lateN++;
      if (late > lateMax) lateMax = late;
    }
    w.xn++;
    w.pi = 0;
    w.quit = false;
    w.rush =sig[e.xw.walk] !== 'walk' && tt.crossingLeft(e.xw.road, now) < (2 * w.xk) / w.speed + 0.5;
    w.mode = M.CROSS;
    w.edge = e;
    w.hl = 0;
    w.yk = 0;
    w.cap = w.speed;
    w.follow = true;
    w.sep = true;
    w.slow = false;
    w.near = 0.6;
    w.hold = 0;
    target(w, w.hx, w.hz);
    onXw[e.xw.id].push(w);
  }

  function retire(w) {
    w.dead = true;
  }

  function pauseEnd(w, t, dur) {
    if (!w.pq || w.pn >= w.pq.length) return t + dur;
    const plan = t + tt.mod(w.pq[w.pn++] - t + T / 2, T) - T / 2;
    const least = t + (dur < 0.8 ? dur : 0.8);
    return plan < least ? least : plan;
  }

  function begin(w, t) {
    const it = w.items[w.ii];
    switch (it.type) {
      case 'vanish':
        if (w.door) w.door.in--;
        cur.despawned.door++;
        if (Math.hypot(w.x - w.edge.bx, w.z - w.edge.bz) > 0.12) cur.visibleSpawns++;
        retire(w);
        return;
      case 'pause':
        if (it.spot) {
          const ax = Math.cos(it.face);
          const az = -Math.sin(it.face);
          let k = (hash2(w.seed, 17, w.ii) - 0.5) * 1.5;
          let x = it.x + ax * k;
          let z = it.z + az * k;
          for (let n = 0; n < 6; n++) {
            let ok = true;
            for (let j = 0; j < standers.length; j++) {
              const o = standers[j];
              if ((o.tx - x) * (o.tx - x) + (o.tz - z) * (o.tz - z) < 0.3) {
                ok = false;
                break;
              }
            }
            if (ok) break;
            k += (n & 1 ? -1 : 1) * 0.62 * (n + 1);
            x = it.x + ax * k;
            z = it.z + az * k;
          }
          free(w, x, z, true);
          w.sep = true;
          w.st = true;
          standers.push(w);
          w.after = 0;
          w.face = it.face;
          w.mode = M.GO;
        } else {
          w.mode = M.PAUSE;
          w.t0 = pauseEnd(w, t, it.dur);
          w.face = w.heading;
        }
        return;
      case 'plat': {
        const R = rail[it.line];
        const pd = R.doors[it.door];
        const s = it.slot < pd.who.length && !pd.who[it.slot] ? it.slot : pd.who.indexOf(null);
        w.line = it.line;
        w.di = it.door;
        w.slot = s;
        w.after = 1;
        w.face = R.face;
        if (s >= 0) {
          pd.who[s] = w;
          free(w, pd.spots[s][0], pd.spots[s][1], true);
          w.follow = false;
          w.mode = M.GO;
        } else {
          w.mode = M.PWAIT;
        }
        return;
      }
      case 'crosswalk':
        w.xe = it;
        if (mayCross(w, it, t)) startCross(w, it);
        else waitAt(w, it);
        return;
      case 'escalator': {
        const esc = it.esc;
        const st = escs[esc.id];
        const tw = 1.5 / w.speed;
        const tb = esc.boardTime(Math.max(t + tw, st.last + 2 * esc.period - 1e-6));
        st.last = tb;
        w.esc = esc;
        w.tb = tb;
        w.t0 = tb - tw;
        w.sx = w.x;
        w.sz = w.z;
        esc.world(esc.riderU(tb, tb), spot);
        w.tx = spot.x;
        w.tz = spot.z;
        w.face = Math.atan2(esc.heading[0], esc.heading[1]);
        w.mode = M.EENTER;
        return;
      }
      case 'gate':
        w.lane = lanes[it.gate.id][it.lane];
        w.t0 = 0;
        w.mode = M.GWAIT;
        return;
      default:
        edge(w, it);
    }
  }

  function finish(w, e, t) {
    if (e.door && !e.inward && e.type === 'walk') w.door.out--;
    if (e.type === 'gate' && w.lane && w.lane.who === w) w.lane.who = null;
    w.ii++;
    begin(w, t);
  }

  function rest(w, dt) {
    w.v = 0;
    w.vx = 0;
    w.vz = 0;
    if (w.pose > 0.004) w.pose -= w.pose * Math.min(1, 10 * dt);
    else w.pose = 0;
  }

  function turn(w, to, k) {
    let d = to - w.heading;
    d -= TAU * Math.round(d / TAU);
    w.heading += d * (k > 1 ? 1 : k);
  }

  function animate(w, dt) {
    const sp = Math.hypot(w.vx, w.vz);
    if (sp > 0.12) turn(w, Math.atan2(w.vx, w.vz), 9 * dt);
    w.gait += sp * dt * GAIT;
    if (w.gait > TAU) w.gait -= TAU;
    const want = sp > 0.6 ? 1 : sp / 0.6;
    w.pose += (want - w.pose) * Math.min(1, 9 * dt);
  }

  function steer(w, t, dt) {
    let dx = w.tx - w.x;
    let dz = w.tz - w.z;
    const d = Math.hypot(dx, dz);
    if (d < w.near || dx * w.lx + dz * w.lz <= 0) return true;
    dx /= d;
    dz /= d;
    let ux = w.ux + (dx - w.ux) * 0.18;
    let uz = w.uz + (dz - w.uz) * 0.18;
    const ul = Math.hypot(ux, uz);
    if (ul < 0.2) {
      ux = dx;
      uz = dz;
    } else {
      ux /= ul;
      uz /= ul;
    }
    w.ux = ux;
    w.uz = uz;
    const nx = -uz;
    const nz = ux;
    let vmax = t < w.hold ? 0 : w.cap;
    if (w.slow) {
      const s = 0.16 + 2.4 * d;
      if (s < vmax) vmax = s;
    }
    let push = 0;
    let jam = false;
    let by = false;
    let near = false;
    let bp = 0;
    let bs = 0;
    let blo = 9;
    let bhi = -9;
    sn = 0;
    if (w.ghost > 0) {
      w.ghost -= dt;
      if (vmax > 0.8) vmax = 0.8;
    } else if (w.follow && w.hl >= 0) {
      const cx = (w.x + 33) | 0;
      const cz = (w.z + 33) | 0;
      const base = w.hl * GRID;
      const e0 = w.edge;
      const l0 = e0 ? (w.z - e0.az) * e0.dx - (w.x - e0.ax) * e0.dz : 0;
      for (let iz = cz - 1; iz <= cz + 1; iz++) {
        if (iz < 0 || iz >= GRID) continue;
        for (let ix = cx - 1; ix <= cx + 1; ix++) {
          if (ix < 0 || ix >= GRID) continue;
          for (let j = head[(base + iz) * GRID + ix]; j >= 0; j = link[j]) {
            const o = P[j];
            if (o === w) continue;
            const rx = o.x - w.x;
            const rz = o.z - w.z;
            const ahead = rx * ux + rz * uz;
            if (ahead < -0.35 || ahead > 1.7) continue;
            const side = rx * nx + rz * nz;
            const as = side < 0 ? -side : side;
            if (as > 0.8) continue;
            const ov = o.vx * ux + o.vz * uz;
            if (o.v < 0.15) {
              const om = o.mode;
              if (om === M.XWAIT || om === M.PAUSE || om === M.PWAIT || om === M.DWAIT || (w.sep && o.edge !== e0)) {
                if (ahead > 0 && as < 0.52) {
                  const m = 1 - ahead / 1.7;
                  bp += 2.5 * m;
                  bs += side * m;
                  const lo = l0 + side;
                  if (lo < blo) blo = lo;
                  if (lo > bhi) bhi = lo;
                  const lim = 0.3 + (ahead > 0.4 ? (ahead - 0.4) * 2.4 : 0);
                  if (lim < vmax) vmax = lim;
                  by = true;
                  if (ahead < d + 0.45) near = true;
                }
                if (sn < 8 && rx * rx + rz * rz < 0.43) {
                  nbx[sn] = rx;
                  nbz[sn] = rz;
                  sn++;
                }
                continue;
              }
            }
            if (w.sep && ahead < 1.3) {
              const s = ((0.8 - as) / 0.8) * (1 - (ahead > 0 ? ahead : 0) / 1.3);
              push += (side < -0.03 || (side < 0.03 && ov < -0.3) ? 1 : -1) * s;
            }
            if (ahead > 0.05 && as < 0.46 && ov > -0.3) {
              if (o.follow && (o.mode === M.WALK || o.mode === M.CROSS || o.mode === M.GO) && w.id < o.id) {
                const oa = -(rx * o.ux + rz * o.uz);
                const os = rx * o.uz - rz * o.ux;
                if (oa > 0.05 && os < 0.46 && os > -0.46) continue;
              }
              const gap = GAP + (ov > 0 ? ov * 0.32 : 0);
              const os = o.vx * nx + o.vz * nz;
              if (ahead > gap && os * side >= 0 && (os > 0.3 || os < -0.3)) {
                const cl = w.v - ov;
                if (as + ((os < 0 ? -os : os) * (ahead - gap)) / (cl > 0.3 ? cl : 0.3) > 0.5) continue;
              }
              const lim = (ahead > gap ? (ahead - gap) * 2.6 : 0) + (ov > 0 ? ov : 0);
              if (lim < vmax) {
                vmax = lim;
                jam = true;
              }
            }
          }
        }
      }
    }
    w.jam = jam;
    if (near && d < 0.75) return true;
    if (by) {
      let sgn = w.dk !== 0 && t - w.du < 0.6 ? w.dk : bs > 0 ? -1 : 1;
      const e0 = w.edge;
      if (e0) {
        const hw = e0.hw < 0.5 ? 0.5 : e0.hw;
        const rp = hw - bhi;
        const rn = hw + blo;
        if (sgn > 0 ? rp < 0.45 && rn > 0.45 : rn < 0.45 && rp > 0.45) sgn = -sgn;
        if (e0.hw < 0.5) w.dodge = 1;
      }
      w.dk = sgn;
      w.du = t;
      push += sgn * bp;
    }
    if (!by) {
      w.pt = t;
      w.pd = d;
      w.qx = w.x;
      w.qz = w.z;
      w.np = 0;
    } else if (t - w.pt > 3) {
      if (w.pd - d < 0.25) w.np++;
      else w.np = 0;
      const moved = Math.hypot(w.x - w.qx, w.z - w.qz);
      w.qx = w.x;
      w.qz = w.z;
      if (moved < 0.3 || w.np >= 2) {
        w.np = 0;
        if (w.xw) w.quit = true;
        else {
          w.ghost = 1.2;
          squeezed++;
        }
      }
      w.pt = t;
      w.pd = d;
    }
    const dv = vmax - w.v;
    w.v += dv > 0 ? Math.min(dv, 2.2 * dt) : Math.max(dv, -6 * dt);
    if (vmax < 0.03 && w.v < 0.06) w.v = 0;
    let mx = ux * w.v;
    let mz = uz * w.v;
    if (push !== 0 && (by || w.v > 0.1)) {
      const p = (push > 0.7 ? 0.7 : push < -0.7 ? -0.7 : push) * (w.v > 1 ? 1 : by && w.v < 0.8 ? 0.8 : w.v);
      mx += nx * p;
      mz += nz * p;
    }
    for (let i = 0; i < sn; i++) {
      const rx = nbx[i];
      const rz = nbz[i];
      const dd = Math.sqrt(rx * rx + rz * rz) + 1e-4;
      const along = (mx * rx + mz * rz) / dd;
      if (along > 0) {
        const k = (dd < 0.44 ? 1 : (0.66 - dd) / 0.22) * along;
        mx -= (rx / dd) * k;
        mz -= (rz / dd) * k;
      }
    }
    w.x += mx * dt;
    w.z += mz * dt;
    const e = w.edge;
    if (e) {
      let hw = e.hw;
      if (w.dodge > 0) {
        w.dodge -= dt;
        if (hw < 0.5) hw = 0.5;
      }
      if (w.xw && hw < 2.2) hw = 2.2;
      const l = (w.z - e.az) * e.dx - (w.x - e.ax) * e.dz;
      const over = l > hw ? l - hw : l < -hw ? l + hw : 0;
      if (over !== 0) {
        const cap = (e.hw < 0.05 && over < 0.15 && over > -0.15 ? 3 : 1.2) * dt;
        const fix = over > cap ? cap : over < -cap ? -cap : over;
        w.x += e.dz * fix;
        w.z -= e.dx * fix;
      }
    }
    w.vx = (w.x - w.px) / dt;
    w.vz = (w.z - w.pz) / dt;
    const mv = Math.hypot(w.vx, w.vz);
    if ((jam && w.v < 0.05) || (by && mv < 0.12)) {
      w.stuck += dt;
      if (w.stuck > (by ? 1.4 : 6)) {
        w.stuck = 0;
        if (by && w.xw) w.quit = true;
        else {
          w.ghost = by ? 1.2 : 1.6;
          if (by) squeezed++;
          else unstuck++;
        }
      }
    } else if (mv > 0.2) w.stuck = 0;
    return false;
  }

  function walk(w, t, dt) {
    const e = w.edge;
    const nxt = w.items[w.ii + 1];
    if (nxt.type === 'crosswalk') {
      const go = mayCross(w, nxt, t);
      w.slow = !go;
      if (!go) {
        const d = Math.hypot(w.tx - w.x, w.tz - w.z);
        if (!w.xw && d < 4.5) claimKerb(w, nxt);
        else if (d < 0.1 || w.quit || (w.stuck > 0.5 && d < 3.2)) {
          w.ii++;
          waitAt(w, nxt);
          rest(w, dt);
          w.stuck = 0;
          w.quit = false;
          return;
        }
      } else if (w.quit) {
        w.quit = false;
        w.ghost = 1.2;
        squeezed++;
      }
    } else if (nxt.approach && doors[nxt.door.id].out > 0 && Math.hypot(w.tx - w.x, w.tz - w.z) < 0.9) w.hold = t + 0.05;
    const done = steer(w, t, dt);
    if (e.type === 'gate' && w.lane && w.lane.who === w && (w.x - e.ax) * e.dx + (w.z - e.az) * e.dz > 1.35) w.lane.who = null;
    animate(w, dt);
    if (done) finish(w, e, t);
  }

  function board(w, R, sv, t) {
    const L = R.L;
    const d = w.di;
    if (w.slot >= 0) R.doors[d].who[w.slot] = null;
    w.slot = -1;
    sv.nextT[d] = t + 0.8;
    const sp = DOOR_SPOTS[5 - (sv.count[d]++ % 6)];
    const a = L.stop + TRAIN.doorOffsets[d];
    const side = (L.axis === 'x' ? w.x : w.z) > a ? 0.28 : -0.28;
    const p0 = pt(L, a + side, L.platEdge + 0.45);
    const p1 = pt(L, a + side * 0.4, L.track + 1.0);
    const p2 = pt(L, a + sp[0], L.track + sp[1]);
    w.path = [p0[0], p0[1], p1[0], p1[1], p2[0], p2[1]];
    w.pi = 0;
    w.sv = sv;
    free(w, p0[0], p0[1], false);
    w.follow = false;
    w.near = 0.1;
    w.mode = M.BOARD;
  }

  function settle(w, R) {
    const L = R.L;
    const along = (L.axis === 'x' ? w.x : w.z) - L.stop;
    const lat = (L.axis === 'x' ? w.z : w.x) - L.track;
    w.x = along;
    w.z = lat;
    w.px = along;
    w.pz = lat;
    w.hl = -1;
    w.v = 0;
    w.vx = 0;
    w.vz = 0;
    w.mode = M.ABOARD;
  }

  function alight(w, R) {
    const L = R.L;
    const a = L.stop + TRAIN.doorOffsets[w.di];
    const from = pt(L, L.stop + w.x, L.track + w.z);
    w.x = from[0];
    w.z = from[1];
    w.px = w.x;
    w.pz = w.z;
    const p0 = pt(L, a + w.jit, L.track + 1.0);
    const p1 = pt(L, a + w.jit, L.platEdge + 0.55);
    const p2 = pt(L, a, L.platEdge + 1.5);
    w.path = [p0[0], p0[1], p1[0], p1[1], p2[0], p2[1]];
    w.pi = 0;
    w.hl = R.level;
    w.yk = R.level;
    free(w, p0[0], p0[1], false);
    w.follow = false;
    w.near = 0.1;
    w.mode = M.ALIGHT;
  }

  function first(pd, w) {
    const n = w.slot < 0 ? pd.who.length : w.slot;
    for (let s = 0; s < n; s++) {
      const o = pd.who[s];
      if (o && o.mode === M.PWAIT) return false;
    }
    return true;
  }

  function update(w, t, dt) {
    w.px = w.x;
    w.pz = w.z;
    switch (w.mode) {
      case M.WALK:
        walk(w, t, dt);
        break;
      case M.ABOARD:
        if (w.pose > 0.004) w.pose *= 0.85;
        break;
      case M.AWAIT: {
        const R = rail[w.line];
        if (t >= w.t0 && w.sv.u >= R.win.open) alight(w, R);
        break;
      }
      case M.ERIDE: {
        if (w.pose > 0.004) w.pose *= 0.85;
        turn(w, w.face, 6 * dt);
        const esc = w.esc;
        if (t >= w.tb + esc.rideTime) {
          esc.world(esc.riderU(w.tb, w.tb + esc.rideTime), spot);
          w.x = spot.x;
          w.z = spot.z;
          w.px = w.x;
          w.pz = w.z;
          const lv = w.items[w.ii].to;
          w.hl = lv.level;
          w.yk = lv.level;
          w.ux = esc.heading[0];
          w.uz = esc.heading[1];
          free(w, esc.leave.x, esc.leave.z, false);
          w.follow = false;
          w.near = 0.1;
          w.v = esc.v;
          w.mode = M.EEXIT;
        }
        break;
      }
      case M.EENTER: {
        if (t < w.t0) {
          rest(w, dt);
          turn(w, w.face, 6 * dt);
          break;
        }
        if (w.claim) {
          w.claim.inbound = 0;
          w.claim = null;
        }
        const f = Math.min(1, (t - w.t0) / (w.tb - w.t0));
        w.x = w.sx + (w.tx - w.sx) * f;
        w.z = w.sz + (w.tz - w.sz) * f;
        w.vx = (w.x - w.px) / dt;
        w.vz = (w.z - w.pz) / dt;
        w.v = Math.hypot(w.vx, w.vz);
        animate(w, dt);
        if (t >= w.tb) {
          w.mode = M.ERIDE;
          w.hl = -1;
          w.v = 0;
          w.vx = 0;
          w.vz = 0;
        }
        break;
      }
      case M.EEXIT:
        if (steer(w, t, dt)) {
          w.ii++;
          begin(w, t);
        }
        animate(w, dt);
        break;
      case M.XWAIT:
        rest(w, dt);
        turn(w, w.face, 6 * dt);
        if (((stepIndex + w.id) & 3) === 0) {
          if (!mayCross(w, w.xe, t)) w.t0 = 0;
          else if (w.t0 === 0) w.t0 = t + 0.1 + 0.4 * w.xr + 0.5 * hash2(w.seed, w.ii, 9);
        }
        if (w.t0 > 0 && t >= w.t0) startCross(w, w.xe);
        break;
      case M.CROSS: {
        const e = w.edge;
        const cw = e.xw;
        if (traffic && ((stepIndex + w.id) & 7) === 0 && groundY(w.x, w.z) < 0.01) {
          const a = cw.along === 'x' ? w.x : w.z;
          const dir = cw.along === 'x' ? e.dx : e.dz;
          w.hold = blockedBy(cw.id, a + dir * 0.35, a + dir * 2.4) ? t + 0.25 : 0;
        }
        w.cap = w.rush || sig[cw.walk] === 'dont' ? w.speed * 1.25 : w.speed;
        const done = steer(w, t, dt);
        animate(w, dt);
        if (done && w.pi === 0) {
          w.pi = 1;
          w.near = 0.3;
          target(w, w.fx, w.fz);
        } else if (done) {
          const list = onXw[cw.id];
          const i = list.indexOf(w);
          if (i >= 0) list.splice(i, 1);
          w.ii++;
          begin(w, t);
        }
        break;
      }
      case M.GO:
        if (steer(w, t, dt)) {
          if (w.after === 0) {
            w.mode = M.PAUSE;
            w.t0 = pauseEnd(w, t, w.items[w.ii].dur);
          } else w.mode = M.PWAIT;
        }
        animate(w, dt);
        break;
      case M.PAUSE:
        rest(w, dt);
        turn(w, w.face, 5 * dt);
        if (t >= w.t0) {
          if (w.st) {
            w.st = false;
            const i = standers.indexOf(w);
            if (i >= 0) standers.splice(i, 1);
          }
          w.ii++;
          begin(w, t);
        }
        break;
      case M.PWAIT: {
        rest(w, dt);
        turn(w, w.face, 5 * dt);
        const R = rail[w.line];
        const sv = R.live;
        if (sv && sv.open && sv.left[w.di] === 0 && t >= sv.nextT[w.di] && first(R.doors[w.di], w)) board(w, R, sv, t);
        break;
      }
      case M.BOARD: {
        const R = rail[w.line];
        const sv = w.sv;
        if (sv.u > R.L.dwell) {
          if (w.pi >= 2) settle(w, R);
          else {
            w.sv = null;
            w.mode = M.PWAIT;
          }
          break;
        }
        if (steer(w, t, dt)) {
          w.pi++;
          if (w.pi === 2) {
            cur.boarded[w.line]++;
            sv.rec.on++;
          }
          if (w.pi >= 3) settle(w, R);
          else target(w, w.path[w.pi * 2], w.path[w.pi * 2 + 1]);
        }
        if (w.mode === M.BOARD) animate(w, dt);
        break;
      }
      case M.ALIGHT:
        if (steer(w, t, dt)) {
          w.pi++;
          if (w.pi === 2) {
            cur.alighted[w.line]++;
            w.sv.rec.off++;
            w.sv.left[w.di]--;
          }
          if (w.pi >= 3) {
            w.sv = null;
            w.ii = 0;
            begin(w, t);
          } else target(w, w.path[w.pi * 2], w.path[w.pi * 2 + 1]);
        }
        animate(w, dt);
        break;
      case M.GWAIT: {
        rest(w, dt);
        const L = w.lane;
        const it = w.items[w.ii];
        if (w.t0 === 0) {
          if (L.who === null && t >= L.next) {
            L.who = w;
            L.next = t + 1.0;
            w.t0 = t + 0.15;
            ctx.emit('gate', { gate: it.gate.id, lane: it.lane, dir: it.dir, t });
          }
        } else if (t >= w.t0) enter(w, it);
        break;
      }
      case M.HOLD:
        if (w.door.in === 0) {
          w.door.out++;
          enter(w, w.items[w.ii]);
        }
        break;
      case M.DWAIT:
        rest(w, dt);
        if (w.door.out === 0) {
          w.door.in++;
          enter(w, w.items[w.ii]);
        }
        break;
      case M.EHOLD: {
        rest(w, dt);
        const st = escs[w.items[w.ii + 1].esc.id];
        if (st.inbound === 0) {
          st.inbound = 1;
          w.claim = st;
          enter(w, w.items[w.ii]);
        }
        break;
      }
      default:
        break;
    }
  }

  function spawn(trip, t) {
    if (P.length >= PEOPLE.max) {
      dropped++;
      return;
    }
    const h = trip.door.hide;
    const w = make(trip, h[0], h[1]);
    const e = trip.items[0];
    w.ux = e.dx;
    w.uz = e.dz;
    w.heading = Math.atan2(e.dx, e.dz);
    w.due = dueAt(trip, t);
    P.push(w);
    cur.spawned.door++;
    begin(w, t);
  }

  function arrive(id, tr, t) {
    const R = rail[id];
    const L = R.L;
    const list = plan.services[id];
    const si = ((Math.round((tt.mod(tr.stopTime, T) - L.offset) / L.headway) % list.length) + list.length) % list.length;
    const src = list[si];
    const sv = { id, si, stop: tr.stopTime, u: t - tr.stopTime, open: false, closed: false, left: [0, 0, 0, 0, 0, 0], nextT: [0, 0, 0, 0, 0, 0], count: [0, 0, 0, 0, 0, 0], rec: { line: id, t: src.stop, off: 0, on: 0 } };
    cur.perStop.push(sv.rec);
    const seen = Math.abs(tr.pos) - TRAIN.length / 2 < 32;
    for (const al of src.alighters) {
      if (P.length >= PEOPLE.max) {
        dropped++;
        continue;
      }
      const w = make(al, al.la, al.ll);
      w.mode = M.AWAIT;
      w.line = id;
      w.sv = sv;
      w.di = al.door;
      w.jit = al.jitter;
      w.t0 = sv.stop + R.win.open + 0.25 + 0.8 * al.order;
      w.heading = R.inFace + (hash2(al.seed, 3, 1) - 0.5) * 0.7;
      w.due = dueAt(al, t);
      w.line = id;
      sv.left[al.door]++;
      P.push(w);
      cur.spawned.train++;
      if (seen) cur.visibleSpawns++;
    }
    for (const s of src.stayers) {
      if (P.length >= PEOPLE.max) {
        dropped++;
        continue;
      }
      const w = make(s, s.la, s.ll);
      w.mode = M.ABOARD;
      w.line = id;
      w.sv = sv;
      w.heading = R.inFace + (s.flip ? Math.PI : 0) + (hash2(s.seed, 3, 1) - 0.5) * 1.2;
      P.push(w);
      cur.spawned.train++;
      if (seen) cur.visibleSpawns++;
    }
    R.live = sv;
  }

  function depart(id, tr) {
    const R = rail[id];
    const sv = R.live;
    R.live = null;
    if (!sv) return;
    const seen = Math.abs(tr.pos) - TRAIN.length / 2 < 32;
    for (let i = 0; i < P.length; i++) {
      const w = P[i];
      if (w.sv !== sv || w.dead) continue;
      if (w.mode === M.ABOARD || w.mode === M.AWAIT) {
        retire(w);
        cur.despawned.train++;
        if (seen) cur.visibleSpawns++;
      }
    }
  }

  function trains(t) {
    for (const id of LINE_IDS) {
      const R = rail[id];
      const tr = tt.trainAt(id, t);
      if (R.was === null) R.was = tr.present;
      if (tr.present && !R.was) arrive(id, tr, t);
      else if (!tr.present && R.was) depart(id, tr);
      R.was = tr.present;
      const sv = R.live;
      if (!sv) continue;
      sv.u = t - sv.stop;
      sv.open = sv.u >= R.win.open + 0.2 && sv.u <= R.win.close - 2.4;
      if (!sv.closed && sv.u >= R.win.close) {
        sv.closed = true;
        for (let i = 0; i < P.length; i++) {
          const w = P[i];
          if (w.goal === id && w.due > 0 && Math.abs(w.due - sv.stop) < 2 && w.mode !== M.ABOARD && w.mode !== M.BOARD) {
            cur.missed++;
            w.due = -1;
          }
        }
      }
    }
  }

  function rebuild() {
    for (let i = 0; i < usedN; i++) head[used[i]] = -1;
    usedN = 0;
    for (let i = 0; i < P.length; i++) {
      const w = P[i];
      if (w.hl < 0) continue;
      let ix = (w.x + 33) | 0;
      let iz = (w.z + 33) | 0;
      if (ix < 0) ix = 0;
      else if (ix >= GRID) ix = GRID - 1;
      if (iz < 0) iz = 0;
      else if (iz >= GRID) iz = GRID - 1;
      const c = (w.hl * GRID + iz) * GRID + ix;
      if (head[c] < 0) used[usedN++] = c;
      link[i] = head[c];
      head[c] = i;
    }
  }

  function step(t, dt) {
    stepIndex = Math.round(t * 60);
    now = t;
    if (firstStep < 0) firstStep = stepIndex;
    if (traffic === undefined) traffic = ctx.service('traffic') || null;
    const idx = stepIndex % STEPS;
    if (idx === 0) {
      cur.population.end = P.length;
      cur.inFlightAtSeam = P.length;
      cur.full = cur.whole;
      last = cur;
      cur = fresh(Math.floor(stepIndex / STEPS), P.length, true);
      cur.valid = stepIndex - firstStep >= 300 * 60;
    }
    sig = tt.signalAt(t);
    trains(t);
    const due = plan.bySteps.get(idx);
    if (due) for (let i = 0; i < due.length; i++) spawn(due[i], t);
    rebuild();
    for (let i = 0; i < P.length; i++) {
      const w = P[i];
      if (!w.dead) update(w, t, dt);
    }
    let n = 0;
    for (let i = 0; i < P.length; i++) if (!P[i].dead) P[n++] = P[i];
    P.length = n;
    if (n < cur.population.min) cur.population.min = n;
    if (n > cur.population.max) cur.population.max = n;
  }

  function frame(t, dt, alpha) {
    const tr1 = tt.trainAt('l1', t);
    const tr2 = tt.trainAt('l2', t);
    D.begin();
    for (let i = 0; i < P.length; i++) {
      const w = P[i];
      const m = w.mode;
      let x;
      let y;
      let z;
      let zone;
      let zoneB;
      let mix = 0;
      if (m === M.ABOARD || m === M.AWAIT) {
        const L = LINES[w.line];
        const a = (w.line === 'l1' ? tr1 : tr2).pos + w.x;
        if (a < -33 || a > 33) continue;
        const c = L.track + w.z;
        x = L.axis === 'x' ? a : c;
        z = L.axis === 'x' ? c : a;
        y = L.plat;
        zone = L.zone;
      } else if (m === M.HOLD) {
        continue;
      } else if (m === M.ERIDE) {
        const esc = w.esc;
        const b = BANKS[esc.spec.bank];
        const tm = t < w.tb ? w.tb : t > w.tb + esc.rideTime ? w.tb + esc.rideTime : t;
        esc.world(esc.riderU(w.tb, tm), spot);
        x = spot.x;
        y = spot.y;
        z = spot.z;
        mix = clamp01((b.topY - y) / b.rise);
        if (b.open) {
          zone = 'street';
          zoneB = 'concourse';
        } else {
          zone = 'concourse';
          zoneB = b.zone;
        }
      } else {
        x = w.px + (w.x - w.px) * alpha;
        z = w.pz + (w.z - w.pz) * alpha;
        const yk = w.yk;
        if (yk === 0) {
          y = walkY(x, z);
          zone = 'street';
        } else if (yk < 4) {
          y = LEVEL_Y[yk];
          zone = LEVEL_ZONE[yk];
        } else {
          const b = yk === 4 ? BANKS.A : BANKS.B;
          y = bankY(b, b.axis === 'x' ? x : z);
          zone = 'street';
          zoneB = 'concourse';
          mix = clamp01((b.topY - y) / b.rise);
        }
      }
      D.put(x, y, z, w.heading, w.gait, w.pose, w.seed, zone, zoneB, mix, w.ghost > 0 ? 2 : STATE[m]);
    }
    D.end();
  }

  function crosswalk(id, lo = -Infinity, hi = Infinity) {
    const out = { count: 0, lo: Infinity, hi: -Infinity };
    const list = onXw[id];
    if (!list) return out;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (groundY(w.x, w.z) >= 0.01) continue;
      const alongX = w.edge.xw.along === 'x';
      const a = alongX ? w.x : w.z;
      const b = a + 1.5 * (alongX ? w.vx : w.vz);
      const p0 = (a < b ? a : b) - 0.25;
      const p1 = (a < b ? b : a) + 0.25;
      if (p1 < lo || p0 > hi) continue;
      out.count++;
      if (p0 < out.lo) out.lo = p0;
      if (p1 > out.hi) out.hi = p1;
    }
    return out;
  }

  function counters() {
    return last && last.full ? last : cur;
  }

  function stats() {
    const c = counters();
    let walking = 0;
    let waiting = 0;
    let riding = 0;
    let aboard = 0;
    for (let i = 0; i < P.length; i++) {
      const m = P[i].mode;
      if (m === M.ABOARD || m === M.AWAIT) aboard++;
      else if (m === M.ERIDE) riding++;
      else if (m === M.WALK || m === M.CROSS || m === M.GO || m === M.EEXIT || m === M.BOARD || m === M.ALIGHT) walking++;
      else waiting++;
    }
    return {
      population: P.length,
      walking,
      waiting,
      riding,
      aboard,
      unstuck,
      squeezed,
      late: `${(lateSum / (lateN || 1)).toFixed(2)}/${lateMax.toFixed(1)}`,
      dropped,
      window: c.window,
      full: c.full,
      valid: c.valid,
      spawned: c.spawned,
      despawned: c.despawned,
      boarded: c.boarded,
      alighted: c.alighted,
      missed: c.missed,
      visibleSpawns: c.visibleSpawns,
      inFlightAtSeam: c.inFlightAtSeam,
      range: c.population,
      perStop: c.perStop.map((s) => `${s.line}@${s.t}:${s.off}/${s.on}`).join(' '),
    };
  }

  return { step, frame, crosswalk, counters, stats, population: () => P.length, people: P };
}
