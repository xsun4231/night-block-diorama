import { DOORS, LINES, PARK, PEOPLE, T, TRAIN } from '../config.js';

export const VANISH = { type: 'vanish' };
export const STEPS = Math.round(T * 60);
export const DOOR_SPOTS = [[0, 0.15], [-0.62, 0.5], [0.62, 0.5], [-0.62, -0.25], [0.62, -0.25], [0, -0.6]];
export const SLOTS = [[-1.05, 0], [1.05, 0], [-1.65, 0], [1.65, 0], [-1.05, 1], [1.05, 1], [-1.65, 1], [1.65, 1]];
export const SLOTS_END = [[-1.05, 0], [-1.65, 0], [-1.05, 1], [-1.65, 1]];

const LNUM = { l1: 1, l2: 2 };
const RING = ['pk_nw', 'pk_ne', 'pk_se', 'pk_sw'];
const PATH_ENDS = ['pk_w', 'pk_n', 'pk_e', 'pk_s'];

export function laneNode(line, door) {
  return line === 'l1' ? `p1w${door}` : `p2n${door}`;
}

export function doorNode(line, door) {
  return `p${LNUM[line]}d${door}`;
}

export function buildPlan(ctx, nav) {
  const tt = ctx.timetable;
  const rng = ctx.rng('crowd');
  const hash = ctx.hash.hash2;
  const lines = ['l1', 'l2'];
  const trips = [];
  const enters = [];
  const services = { l1: [], l2: [] };

  function who() {
    const seed = rng.int(1, 999983);
    return {
      seed,
      speed: PEOPLE.speed + rng.range(-1, 1) * PEOPLE.speedJitter,
      frac: rng.range(0.25, 0.9),
      stairs: hash(seed, 77, 5) < PEOPLE.stairShare,
      lane: rng.int(0, 2),
    };
  }

  function need(a, b, o) {
    const r = nav.route(a, b, o);
    if (!r) throw new Error(`crowd: no route ${a} -> ${b}`);
    return r;
  }

  function flow(items, t0, speed, mark, rec, prec) {
    let t = t0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      switch (it.type) {
        case 'crosswalk': {
          const road = it.xw.road;
          let w = tt.nextWalk(road, t);
          if (w <= t + 1e-6 && tt.walkLeft(road, t) < 3) w = tt.nextWalk(road, t + tt.walkLeft(road, t) + 0.05);
          if (rec) rec.push(tt.mod(w > t ? w : t, T));
          if (w > t + 1e-6) t = w + 1.2;
          t += it.len / speed + 0.8;
          break;
        }
        case 'escalator':
          t = it.esc.boardTime(t + 1.3) + it.esc.rideTime + 1.5 / speed;
          break;
        case 'stairs':
          t += it.len / PEOPLE.stairSpeed;
          break;
        case 'gate':
          t += it.len / speed + 0.3;
          break;
        case 'pause':
          if (prec) prec.push(tt.mod(t + it.dur + it.extra * 0.5, T));
          t += it.dur + it.extra;
          break;
        case 'plat':
        case 'vanish':
          break;
        default:
          if (it.approach && mark) mark.tIn = t;
          t += it.len / speed;
      }
    }
    return t;
  }

  function pauseOp(node, total) {
    if (node.win && total >= 3) return { type: 'pause', dur: total - 1.8, extra: 1.8, spot: true, x: node.win.x, z: node.win.z, face: node.win.face };
    return { type: 'pause', dur: total, extra: 0, spot: false, x: 0, z: 0, face: 0 };
  }

  function windowIndices(items, from, to) {
    const out = [];
    for (let i = from; i < to; i++) {
      const it = items[i];
      if (it.to && it.to.win && it.to.level === 0 && it.type === 'walk' && !it.approach) out.push(i);
    }
    return out;
  }

  function withPause(items, total, required) {
    let lastXw = -1;
    let landing = items.length;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type === 'crosswalk') lastXw = i;
      if (landing === items.length && it.to && it.to.level === 0 && /^(la_|lb_|sA_|sB_)/.test(it.to.name)) landing = i;
    }
    const cands = windowIndices(items, required ? lastXw + 1 : 2, Math.min(landing, items.length - 3));
    let at = -1;
    if (cands.length) at = required ? cands[cands.length - 1] : rng.pick(cands);
    else if (required) {
      let len = 0;
      for (let i = lastXw + 1; i < landing; i++) {
        if (items[i].type === 'walk' && !items[i].door && items[i].to.level === 0 && items[i].hw > 0.5 && items[i].len > len) {
          at = i;
          len = items[i].len;
        }
      }
    }
    if (at < 0) return items;
    const out = items.slice(0, at + 1);
    out.push(pauseOp(items[at].to, total));
    for (let i = at + 1; i < items.length; i++) out.push(items[i]);
    return out;
  }

  function dawdle(edges, dur) {
    let at = -1;
    let hw = 0.5;
    for (let i = 0; i < edges.length - 1; i++) {
      const e = edges[i];
      if (e.type === 'walk' && e.level === 1 && e.hw > hw && edges[i + 1].type === 'walk') {
        at = i;
        hw = e.hw;
      }
    }
    if (at < 0) return edges;
    const out = edges.slice(0, at + 1);
    out.push({ type: 'pause', dur, extra: 0, spot: false, x: 0, z: 0, face: 0 });
    for (let i = at + 1; i < edges.length; i++) out.push(edges[i]);
    return out;
  }

  function spread(n) {
    const out = [];
    const start = rng.int(0, 5);
    for (let i = 0; i < n; i++) out.push((start + i) % 6);
    return rng.shuffle(out);
  }

  function pickDoor(sv) {
    let best = [];
    let min = Infinity;
    for (let d = 0; d < 6; d++) {
      const c = sv.doorCount[d] + (d === 5 ? 0.5 : 0);
      if (c < min - 1e-9) {
        min = c;
        best = [d];
      } else if (Math.abs(c - min) < 1e-9) best.push(d);
    }
    return rng.pick(best);
  }

  const staySpots = [];
  for (const c of TRAIN.carCenters) for (const a of [-1.5, -0.75, 0, 0.75, 1.5]) for (const l of [-0.6, 0.55]) staySpots.push([c + a, l]);

  for (const line of lines) {
    tt.stopsIn(line).forEach((stop, si) => {
      services[line].push({ line, si, stop, alighters: [], stayers: [], boarders: [], doorCount: [0, 0, 0, 0, 0, 0] });
    });
  }

  function safeEnd(tEnd) {
    const m = tt.mod(tEnd, T);
    return m > 7 && m < T - 7;
  }

  for (const line of lines) {
    const other = line === 'l1' ? 'l2' : 'l1';
    const win = tt.doorWindow(line);
    const ow = tt.doorWindow(other);
    const o = LINES[other];
    const count = services[other].length;
    const nTransfer = Math.round(PEOPLE.transfersPerLoop / services[line].length);
    for (const sv of services[line]) {
      const doors = spread(PEOPLE.perTrain);
      const order = [0, 0, 0, 0, 0, 0];
      for (let k = 0; k < PEOPLE.perTrain; k++) {
        const door = doors[k];
        const ord = order[door]++;
        const w = who();
        const spot = DOOR_SPOTS[ord % DOOR_SPOTS.length];
        const al = { ...w, kind: k < nTransfer ? 'transfer' : 'out', line, door, order: ord, la: TRAIN.doorOffsets[door] + spot[0], ll: spot[1], jitter: rng.range(-0.3, 0.3), items: null };
        const tWalk = sv.stop + win.open + 0.25 + 0.8 * ord + 2.6;
        if (al.kind === 'transfer') {
          const probe = need(doorNode(line, door), laneNode(other, rng.int(0, 5)), w);
          const ta = flow(probe.edges, tWalk, w.speed);
          const k2 = Math.ceil((ta + 15 - ow.close - o.offset) / o.headway);
          const stopAbs = o.offset + k2 * o.headway;
          const target = services[other][((k2 % count) + count) % count];
          const j = pickDoor(target);
          target.doorCount[j]++;
          const r = need(doorNode(line, door), laneNode(other, j), w);
          const plat = { type: 'plat', line: other, door: j, slot: 0, service: target.si };
          let edges = r.edges;
          const gone = stopAbs - o.headway + ow.close + 1.5 - flow(edges, tWalk, w.speed);
          if (gone > 0) edges = dawdle(edges, gone);
          al.items = [...edges, plat];
          al.dueStop = tt.mod(stopAbs, T);
          target.boarders.push({ plat, lead: stopAbs - flow(edges, tWalk, w.speed) });
        } else {
          let items = null;
          let mark = null;
          let tEnd = 0;
          let dest = null;
          for (let tries = 0; tries < 8; tries++) {
            dest = rng.pick(DOORS);
            items = [...need(doorNode(line, door), `${dest.id}_hide`, w).edges, VANISH];
            mark = { tIn: 0 };
            tEnd = flow(items, tWalk, w.speed, mark);
            if (safeEnd(tEnd)) break;
          }
          al.items = items;
          enters.push({ door: dest.id, a: mark.tIn, b: tEnd });
        }
        al.xt = [];
        al.pt = [];
        flow(al.items, tWalk, w.speed, null, al.xt, al.pt);
        sv.alighters.push(al);
      }
      const pool = rng.shuffle(staySpots.slice());
      for (let k = 0; k < PEOPLE.stayersPerTrain; k++) sv.stayers.push({ seed: rng.int(1, 999983), la: pool[k][0], ll: pool[k][1], flip: rng.chance(0.5) });
    }
  }

  for (const line of lines) {
    for (const sv of services[line]) {
      const want = PEOPLE.perTrain - sv.boarders.length;
      for (let k = 0; k < want; k++) {
        const w = who();
        const door = pickDoor(sv);
        sv.doorCount[door]++;
        const origin = rng.pick(DOORS);
        const r = need(`${origin.id}_hide`, laneNode(line, door), w);
        const plat = { type: 'plat', line, door, slot: 0, service: sv.si };
        let items = [...r.edges, plat];
        const ta = sv.stop - rng.range(14, 42);
        let ts = ta - r.edges.reduce((s, e) => s + (e.type === 'crosswalk' ? e.len / PEOPLE.speed : e.cost), 0) + 12;
        let arr = flow(items, ts, w.speed);
        for (let guard = 0; arr > ta && guard < 1600; guard++) {
          ts -= 0.25;
          arr = flow(items, ts, w.speed);
        }
        const slack = ta - arr;
        if (slack > 1.5) items = withPause(items, slack, true);
        trips.push({ ...w, kind: 'in', door: origin, t: ts, items, enter: null, dueStop: sv.stop, ta });
        sv.boarders.push({ plat, lead: sv.stop - ta });
      }
    }
  }

  for (const line of lines) {
    for (const sv of services[line]) {
      for (let d = 0; d < 6; d++) {
        const list = sv.boarders.filter((b) => b.plat.door === d).sort((a, b) => b.lead - a.lead);
        list.forEach((b, i) => {
          b.plat.slot = i;
        });
      }
    }
  }

  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) > 18;

  function walkerItems(kind, origin, dest, w) {
    const from = `${origin.id}_hide`;
    const to = `${dest.id}_hide`;
    if (kind === 'park') {
      const ring = rng.pick(RING);
      const r1 = need(from, ring, w);
      let entry = null;
      for (const e of r1.edges) if (PATH_ENDS.includes(e.to.name)) entry = e.to.name;
      let best = null;
      for (const x of PATH_ENDS) {
        if (x === entry) continue;
        const ra = need(ring, x, w);
        const rb = need(x, to, w);
        if (rb.edges.some((e) => RING.includes(e.to.name))) continue;
        if (!best || ra.time + rb.time < best.time) best = { time: ra.time + rb.time, edges: [...ra.edges, ...rb.edges] };
      }
      if (!best) return null;
      const node = nav.node(ring);
      const cx = PARK.center[0];
      const cz = PARK.center[1];
      const ang = Math.atan2(node.z - cz, node.x - cx) + rng.range(-0.3, 0.3);
      const rad = rng.range(2.6, 2.9);
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const stand = { type: 'pause', dur: rng.range(6, 20), extra: 1.8, spot: true, x, z, face: Math.atan2(cx - x, cz - z) };
      return [...r1.edges, stand, ...best.edges, VANISH];
    }
    if (kind === 'plaza') {
      const strip = rng.chance(0.5) ? ['se_ps', 'pc'] : ['se_pe', 'pc'];
      let best = null;
      for (const [v1, v2] of [strip, [strip[1], strip[0]]]) {
        const a = need(from, v1, w);
        const b = need(v1, v2, w);
        const c = need(v2, to, w);
        const time = a.time + b.time + c.time;
        if (!best || time < best.time) best = { time, edges: [...a.edges, ...b.edges, ...c.edges] };
      }
      return [...best.edges, VANISH];
    }
    const r = need(from, to, w);
    if (r.time < 25) return null;
    let items = [...r.edges, VANISH];
    if (rng.chance(0.4)) items = withPause(items, rng.range(5, 11), false);
    return items;
  }

  const kinds = [];
  for (let i = 0; i < PEOPLE.walkersPerLoop; i++) kinds.push(i < PEOPLE.parkTrips ? 'park' : i < PEOPLE.parkTrips + PEOPLE.plazaTrips ? 'plaza' : 'd2d');
  rng.shuffle(kinds);
  kinds.forEach((kind, i) => {
    const w = who();
    w.stairs = false;
    const ts = (i + rng.next()) * (T / kinds.length);
    let items = null;
    let origin = null;
    let dest = null;
    let mark = null;
    let tEnd = 0;
    for (let tries = 0; tries < 40; tries++) {
      origin = rng.pick(DOORS);
      dest = rng.pick(DOORS);
      if (dest === origin || (kind === 'd2d' && !far(origin, dest))) continue;
      const cand = walkerItems(kind, origin, dest, w);
      if (!cand) continue;
      mark = { tIn: 0 };
      tEnd = flow(cand, ts, w.speed, mark);
      items = cand;
      if (safeEnd(tEnd)) break;
    }
    if (!items) return;
    const enter = { door: dest.id, a: mark.tIn, b: tEnd };
    enters.push(enter);
    trips.push({ ...w, kind, door: origin, t: ts, items, enter });
  });

  function hit(t0, dur, e) {
    const span = e.b - e.a + 3;
    const s = tt.mod(e.a - 1.5 - t0, T);
    return s < dur || s > T - span;
  }

  for (let pass = 0; pass < 2; pass++) {
    for (const d of DOORS) {
      const list = trips.filter((p) => p.door === d).sort((a, b) => tt.mod(a.t, T) - tt.mod(b.t, T));
      for (let i = list.length - 2; i >= 0; i--) {
        const gap = tt.mod(list[i + 1].t, T) - tt.mod(list[i].t, T);
        if (gap < 1.6) list[i].t -= 1.6 - gap;
      }
    }
    for (const trip of trips) {
      const mine = enters.filter((e) => e.door === trip.door.id && e !== trip.enter);
      let moved = false;
      for (let guard = 0; guard < 240 && mine.some((e) => hit(trip.t, 3.6, e)); guard++) {
        trip.t -= 0.25;
        moved = true;
      }
      if (moved && trip.enter) {
        const mark = { tIn: 0 };
        trip.enter.b = flow(trip.items, trip.t, trip.speed, mark);
        trip.enter.a = mark.tIn;
      }
    }
  }

  for (const trip of trips) {
    if (trip.ta !== undefined) {
      const early = trip.ta - flow(trip.items, trip.t, trip.speed);
      if (early > 1.5) {
        const op = trip.items.find((it) => it.type === 'pause');
        if (op) op.dur += early;
        else trip.items = withPause(trip.items, early, true);
      }
    }
    trip.step = Math.round(tt.mod(trip.t, T) * 60) % STEPS;
    trip.xt = [];
    trip.pt = [];
    flow(trip.items, trip.t, trip.speed, null, trip.xt, trip.pt);
  }
  const bySteps = new Map();
  for (const trip of trips) {
    if (!bySteps.has(trip.step)) bySteps.set(trip.step, []);
    bySteps.get(trip.step).push(trip);
  }

  return { trips, bySteps, services };
}
