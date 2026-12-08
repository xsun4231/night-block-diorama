import { BANKS, CROSSWALKS, DOORS, GATES, LEVEL, LINES, PEOPLE, TRAIN } from '../config.js';

export const LEVEL_Y = [LEVEL.street, LEVEL.conc.floor, LEVEL.l1.plat, LEVEL.l2.plat];
export const LEVEL_ZONE = ['street', 'concourse', 'line1', 'line2'];
export const KERB_BACK = 0.55;

const WINDOWS = {
  pf_d1: [-21.4, 24.75, Math.PI],
  pf_d2: [-17.6, 24.75, Math.PI],
  sw_d3: [-11.2, 19.8, -Math.PI / 2],
  sw_d4: [-18.2, 11.2, 0],
  ne_d7: [11.2, -17.2, Math.PI / 2],
  ne_d8: [20.8, -11.2, Math.PI],
  pe_d6: [24.75, -13.9, -Math.PI / 2],
  pe_d5: [24.75, -24.8, -Math.PI / 2],
};

const STUBS = { D1: 'pf_d1', D2: 'pf_d2', D3: 'sw_d3', D4: 'sw_d4', D5: 'pe_d5', D6: 'pe_d6', D7: 'ne_d7', D8: 'ne_d8', D9: 'nw_d9', D10: 'nw_d10', D11: 'nw_d11' };

function levelOf(y) {
  if (y > -1) return 0;
  if (y > -8) return 1;
  if (y > -15) return 2;
  return 3;
}

export function buildGraph(escalators) {
  const nodes = [];
  const edges = [];
  const byName = {};

  function N(name, x, z, level) {
    const n = { id: nodes.length, name, x, z, level, y: LEVEL_Y[level], out: [], win: null };
    nodes.push(n);
    byName[name] = n;
    return n;
  }

  function E(a, b, type, hw, o = {}) {
    const A = byName[a];
    const B = byName[b];
    if (!A || !B) throw new Error(`nav: unknown node ${A ? b : a}`);
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const len = Math.hypot(dx, dz);
    const level = o.level === undefined ? Math.max(A.level, B.level) : o.level;
    const e = {
      id: edges.length,
      from: A,
      to: B,
      type,
      hw,
      len,
      ax: A.x,
      az: A.z,
      bx: B.x,
      bz: B.z,
      dx: dx / len,
      dz: dz / len,
      level,
      zone: level < 4 ? level : 0,
      bank: null,
      esc: null,
      gate: null,
      xw: null,
      door: null,
      inward: false,
      approach: false,
      hold: false,
      two: false,
      hl: 0,
      cost: len / PEOPLE.speed,
      ...o,
    };
    e.level = level;
    edges.push(e);
    A.out.push(e);
    return e;
  }

  function L(a, b, type, hw, o) {
    E(a, b, type, hw, { ...o, two: true });
    E(b, a, type, hw, { ...o, two: true });
  }

  const W = 'walk';
  const SW = 1.25;
  const PZ = 1.1;

  N('c_sw', -10, 10, 0);
  N('c_nw', -10, -10, 0);
  N('c_ne', 10, -10, 0);
  N('c_se', 10, 10, 0);

  const ends = { zp: ['c_sw', 'c_se'], zn: ['c_nw', 'c_ne'], xp: ['c_ne', 'c_se'], xn: ['c_nw', 'c_sw'] };
  for (const cw of CROSSWALKS) {
    const reach = cw.span[1] + KERB_BACK;
    const a = `${cw.id}_a`;
    const b = `${cw.id}_b`;
    if (cw.along === 'x') {
      N(a, -reach, cw.at, 0);
      N(b, reach, cw.at, 0);
    } else {
      N(a, cw.at, -reach, 0);
      N(b, cw.at, reach, 0);
    }
    L(ends[cw.id][0], a, W, SW);
    L(ends[cw.id][1], b, W, SW);
    const wait = 16;
    E(a, b, 'crosswalk', SW, { xw: cw, side: 0, cost: (2 * reach) / PEOPLE.speed + wait });
    E(b, a, 'crosswalk', SW, { xw: cw, side: 1, cost: (2 * reach) / PEOPLE.speed + wait });
  }

  N('sw_d3', -10, 17, 0);
  N('sw_p', -10, 25.75, 0);
  N('sw_d4', -21, 10, 0);
  N('pf_d2', -15, 25.75, 0);
  N('pf_d1', -24, 25.75, 0);
  N('pf_a', -28.9, 25.75, 0);
  N('nw_d9', -10, -20, 0);
  N('nw_d10', -21, -10, 0);
  N('nw_d11', -27, -10, 0);
  N('ne_d7', 10, -20, 0);
  N('ne_d8', 18, -10, 0);
  N('ne_p', 25.75, -10, 0);
  N('pe_d6', 25.75, -16.5, 0);
  N('pe_d5', 25.75, -22, 0);
  N('pe_b', 25.75, -29.3, 0);
  N('se_pw', 10, 18, 0);
  N('se_ps', 10, 26.6, 0);
  N('se_pn', 18, 10, 0);
  N('se_pe', 26.6, 10, 0);
  N('ps_m', 18, 27.9, 0);
  N('pc', 27.9, 27.9, 0);
  N('pe_m', 27.9, 18, 0);

  L('c_sw', 'sw_d3', W, SW);
  L('sw_d3', 'sw_p', W, SW);
  L('c_sw', 'sw_d4', W, SW);
  L('sw_p', 'pf_d2', W, PZ);
  L('pf_d2', 'pf_d1', W, PZ);
  L('pf_d1', 'pf_a', W, PZ);
  L('c_nw', 'nw_d9', W, SW);
  L('c_nw', 'nw_d10', W, SW);
  L('nw_d10', 'nw_d11', W, SW);
  L('c_ne', 'ne_d7', W, SW);
  L('c_ne', 'ne_d8', W, SW);
  L('ne_d8', 'ne_p', W, SW);
  L('ne_p', 'pe_d6', W, PZ);
  L('pe_d6', 'pe_d5', W, PZ);
  L('pe_d5', 'pe_b', W, PZ);
  L('c_se', 'se_pw', W, SW);
  L('se_pw', 'se_ps', W, SW);
  L('c_se', 'se_pn', W, SW);
  L('se_pn', 'se_pe', W, SW);
  L('se_ps', 'ps_m', W, 1.9);
  L('ps_m', 'pc', W, 3.0);
  L('se_pe', 'pe_m', W, 1.9);
  L('pe_m', 'pc', W, 3.0);

  N('pk_w', 15, 18, 0);
  N('pk_n', 18, 15, 0);
  N('pk_e', 21, 18, 0);
  N('pk_s', 18, 21, 0);
  N('pk_nw', 16.8, 16.8, 0);
  N('pk_ne', 19.2, 16.8, 0);
  N('pk_se', 19.2, 19.2, 0);
  N('pk_sw', 16.8, 19.2, 0);
  L('se_pw', 'pk_w', W, 0.95);
  L('se_pn', 'pk_n', W, 0.95);
  L('pk_e', 'pe_m', W, 0.95);
  L('pk_s', 'ps_m', W, 0.95);
  for (const [a, b] of [['pk_w', 'pk_nw'], ['pk_w', 'pk_sw'], ['pk_n', 'pk_nw'], ['pk_n', 'pk_ne'], ['pk_e', 'pk_ne'], ['pk_e', 'pk_se'], ['pk_s', 'pk_se'], ['pk_s', 'pk_sw']]) L(a, b, W, 0.4);
  for (const [a, b] of [['pk_nw', 'pk_ne'], ['pk_ne', 'pk_se'], ['pk_se', 'pk_sw'], ['pk_sw', 'pk_nw']]) L(a, b, W, 0.1);

  for (const d of DOORS) {
    const out = `${d.id}_out`;
    const inn = `${d.id}_in`;
    const hide = `${d.id}_hide`;
    N(out, d.out[0], d.out[1], 0);
    N(inn, d.inside[0], d.inside[1], 0);
    N(hide, d.hide[0], d.hide[1], 0);
    const stub = STUBS[d.id];
    E(stub, out, W, 0.3, { door: d, inward: true, approach: true });
    E(out, stub, W, 0.3, { door: d });
    E(out, inn, 'door', 0, { door: d, inward: true });
    E(inn, out, 'door', 0, { door: d });
    E(inn, hide, 'vestibule', 0, { door: d, inward: true });
    E(hide, inn, 'vestibule', 0, { door: d });
  }

  for (const name in WINDOWS) {
    const w = WINDOWS[name];
    byName[name].win = { x: w[0], z: w[1], face: w[2] };
  }

  for (const id in escalators) {
    const esc = escalators[id];
    const bank = BANKS[esc.spec.bank];
    N(`${id}_app`, esc.approach.x, esc.approach.z, levelOf(esc.approach.y));
    N(`${id}_lv`, esc.leave.x, esc.leave.z, levelOf(esc.leave.y));
    E(`${id}_app`, `${id}_lv`, 'escalator', 0, { esc, bank, cost: esc.rideTime + 4.5, level: 9 });
  }

  const A = BANKS.A;
  const B = BANKS.B;
  const stairCost = A.run / PEOPLE.stairSpeed;

  N('la_s0', -31.15, 25.5, 0);
  N('la_sm', -31.15, 28.3, 0);
  N('la_s1', -31.15, 30.3, 0);
  N('la_n0', -30.5, 26.55, 0);
  N('la_nm', -30.5, 27.4, 0);
  E('pf_a', 'la_s0', W, 0.15);
  E('la_s0', 'la_sm', W, 0);
  E('la_sm', 'la_s1', W, 0);
  E('la_s1', 'A_down_app', W, 0);
  E('A_up_lv', 'la_nm', W, 0);
  E('la_nm', 'la_n0', W, 0);
  E('la_n0', 'pf_a', W, 0.15);
  N('sA_dt0', -29.0, 28.81, 0);
  N('sA_dt', A.topA, 28.81, 0);
  N('sA_db', A.botA, 28.81, 1);
  N('sA_db1', -16.2, 28.81, 1);
  N('sA_ub1', -16.2, 27.94, 1);
  N('sA_ub', A.botA, 27.94, 1);
  N('sA_ut', A.topA, 27.94, 0);
  N('sA_ut0', -29.2, 27.94, 0);
  E('la_sm', 'sA_dt0', W, 0);
  E('sA_dt0', 'sA_dt', W, 0);
  E('sA_dt', 'sA_db', 'stairs', 0, { bank: A, level: 4, cost: stairCost });
  E('sA_db', 'sA_db1', W, 0);
  E('sA_ub1', 'sA_ub', W, 0);
  E('sA_ub', 'sA_ut', 'stairs', 0, { bank: A, level: 4, cost: stairCost });
  E('sA_ut', 'sA_ut0', W, 0);
  E('sA_ut0', 'la_nm', W, 0);

  N('lb_e0', 26.5, -30.5, 0);
  N('lb_w1', 30.4, -31.15, 0);
  N('lb_w0', 25.4, -31.15, 0);
  E('pe_b', 'lb_e0', W, 0.15);
  E('lb_e0', 'B_down_app', W, 0);
  E('B_up_lv', 'lb_w1', W, 0);
  E('lb_w1', 'lb_w0', W, 0);
  E('lb_w0', 'pe_b', W, 0.15);
  N('sB_dt0', 27.94, -28.95, 0);
  N('sB_dt', 27.94, B.topA, 0);
  N('sB_db', 27.94, B.botA, 1);
  N('sB_db1', 27.94, -16.2, 1);
  N('sB_ub1', 28.81, -16.2, 1);
  N('sB_ub', 28.81, B.botA, 1);
  N('sB_ut', 28.81, B.topA, 0);
  N('sB_ut0', 28.81, -29.75, 0);
  E('pe_b', 'sB_dt0', W, 0.1);
  E('sB_dt0', 'sB_dt', W, 0);
  E('sB_dt', 'sB_db', 'stairs', 0, { bank: B, level: 5, cost: stairCost });
  E('sB_db', 'sB_db1', W, 0);
  E('sB_ub1', 'sB_ub', W, 0);
  E('sB_ub', 'sB_ut', 'stairs', 0, { bank: B, level: 5, cost: stairCost });
  E('sB_ut', 'sB_ut0', W, 0);
  E('sB_ut0', 'pe_b', W, 0.1);

  N('cF_w', -5.0, 29.0, 1);
  N('cF_m', 8, 29.0, 1);
  N('cF_e', 20.5, 29.0, 1);
  N('K_w', 23.4, 27.8, 1);
  N('K_e', 28.6, 27.8, 1);
  N('cR_c', 29.0, 24.6, 1);
  N('cR_s', 29.0, 9.2, 1);
  N('R_w1', 27.8, 7.4, 1);
  N('R_w0', 27.8, -3.6, 1);
  N('cR_n', 29.0, -5.4, 1);
  L('cF_w', 'cF_m', W, 2.15);
  L('cF_m', 'cF_e', W, 2.15);
  L('cF_e', 'K_w', W, 0.6);
  L('K_w', 'K_e', W, 0.95);
  L('K_e', 'cR_c', W, 0.6);
  L('cR_c', 'cR_s', W, 2.15);
  L('cR_s', 'R_w1', W, 0.6);
  L('R_w1', 'R_w0', W, 0.95);
  L('R_w0', 'cR_n', W, 0.6);

  N('h1_s', 30.5, 28.5, 1);
  N('h1_n1', 31.15, 30.4, 1);
  N('h1_n0', 31.15, 28.3, 1);
  E('K_e', 'h1_s', W, 0.15);
  E('cR_c', 'h1_s', W, 0.3);
  E('h1_s', 'L1_down_app', W, 0);
  E('L1_up_lv', 'h1_n1', W, 0);
  E('h1_n1', 'h1_n0', W, 0);
  E('h1_n0', 'K_e', W, 0.15);
  E('h1_n0', 'cR_c', W, 0.3);

  N('h2_q', 29.95, -3.2, 1);
  N('h2_x', 31.0, -4.0, 1);
  E('cR_n', 'h2_q', W, 0.2);
  E('R_w0', 'h2_q', W, 0.2);
  E('h2_q', 'L2_down_app', W, 0);
  E('L2_up_lv', 'h2_x', W, 0);
  E('h2_x', 'cR_n', W, 0.3);

  function gates(g, lobby) {
    const along = (a, lane) => (g.axis === 'x' ? [a, lane] : [lane, a]);
    g.inbound.forEach((l, rank) => {
      const q = `g${g.id}${l}_q`;
      const i = `g${g.id}${l}_i`;
      const o = `g${g.id}${l}_o`;
      N(q, ...along(g.at - 2.1, g.lanes[l]), 1);
      N(i, ...along(g.at - 1.0, g.lanes[l]), 1);
      N(o, ...along(g.at + 1.0, g.lanes[l]), 1);
      E(lobby.down, q, W, 0.25);
      E(lobby.stairDown, q, W, 0.2);
      E(q, i, W, 0);
      E(i, o, 'gate', 0, { gate: g, lane: l, dir: 'in', rank, cost: 2 / PEOPLE.speed + 0.5 });
      E(o, lobby.paid, W, 0.3);
    });
    g.outbound.forEach((l, rank) => {
      const q = `g${g.id}${l}_q`;
      const i = `g${g.id}${l}_i`;
      const o = `g${g.id}${l}_o`;
      N(q, ...along(g.at + 2.1, g.lanes[l]), 1);
      N(i, ...along(g.at + 1.0, g.lanes[l]), 1);
      N(o, ...along(g.at - 1.0, g.lanes[l]), 1);
      E(lobby.paid, q, W, 0.3);
      E(q, i, W, 0);
      E(i, o, 'gate', 0, { gate: g, lane: l, dir: 'out', rank, cost: 2 / PEOPLE.speed + 0.5 });
      E(o, lobby.up, W, 0.25);
      E(o, lobby.stairUp, W, 0.2);
    });
  }

  gates(GATES.A, { down: 'A_down_lv', stairDown: 'sA_db1', up: 'A_up_app', stairUp: 'sA_ub1', paid: 'cF_w' });
  gates(GATES.B, { down: 'B_down_lv', stairDown: 'sB_db1', up: 'B_up_app', stairUp: 'sB_ub1', paid: 'cR_n' });

  const P = 'platform';
  const d1 = TRAIN.doorOffsets.map((o) => LINES.l1.stop + o);
  const d2 = TRAIN.doorOffsets.map((o) => LINES.l2.stop + o);
  for (let i = 0; i < 6; i++) {
    N(`p1w${i}`, d1[i], 30.0, 2);
    N(`p1e${i}`, d1[i], 30.95, 2);
    N(`p1d${i}`, d1[i], 28.9, 2);
    N(`p2n${i}`, 30.95, d2[i], 3);
    N(`p2s${i}`, 30.0, d2[i], 3);
    N(`p2d${i}`, 28.9, d2[i], 3);
  }
  E('L1_down_lv', 'p1w5', P, 0.2);
  for (let i = 5; i > 0; i--) E(`p1w${i}`, `p1w${i - 1}`, P, 0.2);
  for (let i = 0; i < 5; i++) E(`p1e${i}`, `p1e${i + 1}`, P, 0.2);
  E('p1e5', 'L1_up_app', P, 0, { hold: true });
  for (let i = 0; i < 6; i++) E(`p1d${i}`, `p1e${i}`, P, 0.25);

  N('p2_l0', 28.85, 28.9, 3);
  N('p2_l1', 28.85, 19.0, 3);
  N('p2_ni', 30.95, 17.2, 3);
  N('p2_si', 30.0, 17.6, 3);
  N('p2_k0', 28.25, 19.4, 3);
  N('p2_k1', 28.25, 28.5, 3);
  N('p2_lb', 29.3, 30.7, 3);
  E('L2_down_lv', 'p2_l0', P, 0.1);
  E('p2_l0', 'p2_l1', P, 0);
  E('p2_l1', 'p2_ni', P, 0.1);
  E('p2_ni', 'p2n5', P, 0.2);
  for (let i = 5; i > 0; i--) E(`p2n${i}`, `p2n${i - 1}`, P, 0.2);
  for (let i = 0; i < 5; i++) E(`p2s${i}`, `p2s${i + 1}`, P, 0.2);
  E('p2s5', 'p2_si', P, 0.2);
  E('p2_si', 'p2_k0', P, 0.1);
  E('p2_k0', 'p2_k1', P, 0);
  E('p2_k1', 'p2_lb', P, 0.1);
  E('p2_lb', 'L2_up_app', P, 0);
  for (let i = 0; i < 6; i++) E(`p2d${i}`, `p2s${i}`, P, 0.25);

  for (const e of edges) {
    const a = e.from.name;
    const b = e.to.name;
    if (e.type === 'stairs') e.hl = e.bank === BANKS.A ? 4 : 5;
    else if (a.startsWith('sA_') && b.startsWith('sA_')) e.hl = 4;
    else if (a.startsWith('sB_') && b.startsWith('sB_')) e.hl = 5;
    else e.hl = e.level < 4 ? e.level : 0;
  }

  const cache = new Map();
  const dist = new Float64Array(nodes.length);
  const prev = new Array(nodes.length);
  const done = new Uint8Array(nodes.length);

  function route(from, to, opts = {}) {
    const a = typeof from === 'string' ? byName[from] : nodes[from];
    const b = typeof to === 'string' ? byName[to] : nodes[to];
    if (!a || !b) return null;
    const stairs = !!opts.stairs;
    const lane = opts.lane === undefined ? 0 : opts.lane;
    const key = `${a.id}|${b.id}|${stairs ? 1 : 0}|${lane}`;
    if (cache.has(key)) return cache.get(key);
    dist.fill(Infinity);
    done.fill(0);
    prev.fill(null);
    dist[a.id] = 0;
    for (;;) {
      let best = -1;
      let bd = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        if (!done[i] && dist[i] < bd) {
          bd = dist[i];
          best = i;
        }
      }
      if (best < 0 || best === b.id) break;
      done[best] = 1;
      const out = nodes[best].out;
      for (let k = 0; k < out.length; k++) {
        const e = out[k];
        let c = e.cost;
        if (e.type === 'stairs') {
          if (!stairs) continue;
        } else if (e.type === 'escalator') {
          if (stairs && e.bank.stairs) continue;
        } else if (e.type === 'gate') {
          if (e.rank !== lane) c += 4;
        }
        const nd = bd + c;
        if (nd < dist[e.to.id]) {
          dist[e.to.id] = nd;
          prev[e.to.id] = e;
        }
      }
    }
    let result = null;
    if (dist[b.id] < Infinity) {
      const list = [];
      for (let e = prev[b.id]; e; e = prev[e.from.id]) list.push(e);
      list.reverse();
      result = { edges: list, time: dist[b.id] };
    }
    cache.set(key, result);
    return result;
  }

  return { nodes, edges, byName, route, node: (name) => byName[name], doors1: d1, doors2: d2 };
}
