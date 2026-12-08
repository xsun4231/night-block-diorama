import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh } from 'three';
import { buildSchedule } from './trafficSchedule.js';
import { ATLAS, buildModels, drawAtlas } from './trafficModels.js';

const RATE = 60;
const MAXV = 96;
const BLINK = 40;
const DIAG = Math.SQRT1_2;
const ROADS = ['ew', 'ns'];

function flatQuad(x0, x1) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([x0, 0, -0.5, x0, 0, 0.5, x1, 0, 0.5, x0, 0, -0.5, x1, 0, 0.5, x1, 0, -0.5], 3));
  g.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeBoundingSphere();
  return g;
}

function lensBox() {
  const h = 0.5;
  const quads = [
    [[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]],
    [[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]],
    [[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]],
    [[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]],
    [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]],
  ];
  const pos = [];
  for (const q of quads) {
    for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i][0], q[i][1], q[i][2]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function instanced(geometry, material, cap, colors) {
  const mesh = new InstancedMesh(geometry, material, cap);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  if (colors) {
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
  }
  return mesh;
}

function put(a, i, xx, xy, xz, yx, yy, yz, zx, zy, zz, px, py, pz) {
  const o = i * 16;
  a[o] = xx;
  a[o + 1] = xy;
  a[o + 2] = xz;
  a[o + 3] = 0;
  a[o + 4] = yx;
  a[o + 5] = yy;
  a[o + 6] = yz;
  a[o + 7] = 0;
  a[o + 8] = zx;
  a[o + 9] = zy;
  a[o + 10] = zz;
  a[o + 11] = 0;
  a[o + 12] = px;
  a[o + 13] = py;
  a[o + 14] = pz;
  a[o + 15] = 1;
}

export default async function traffic(ctx) {
  const { APPROACHES, BLOCK, CROSSWALKS, IDM, STREET, T } = ctx.config;
  const { kelvin, lin, TONE } = ctx.palette;
  const LOOP = Math.round(T * RATE);
  const HALF = STREET.pathHalf;
  const SL = HALF - STREET.stopLine;
  const STOP = SL - 1;
  const NL = APPROACHES[0].lanes.length;
  const CURB = Math.abs(APPROACHES[0].lanes[NL - 1]);
  const R = STREET.turnRadius;
  const ARC0 = HALF - CURB - R;
  const ARC1 = ARC0 + (R * Math.PI) / 2;
  const SHIFT = HALF + CURB + R - ARC1;
  const YIELD = SL + 7.4;
  const LEAVE = 56.2;
  const MERGE = 66;
  const END = 2 * HALF;
  const BAND_IN = HALF - STREET.crosswalkCenter - STREET.crosswalkWidth / 2;
  const BAND_OUT = HALF + STREET.crosswalkCenter - STREET.crosswalkWidth / 2;
  const EDGE = BLOCK.half;

  const query = (id, a, b) => ({ id, lo: Math.min(a, b), hi: Math.max(a, b), stamp: -1, on: false });
  const lanes = [];
  APPROACHES.forEach((ap, ai) => {
    const hx = ap.heading[0];
    const hz = ap.heading[1];
    const rx = -hz;
    const rz = hx;
    const dir = hx + hz;
    const inId = ap.axis + (dir > 0 ? 'n' : 'p');
    const outId = ap.axis + (dir > 0 ? 'p' : 'n');
    const destAp = Math.max(0, APPROACHES.findIndex((q) => q.id === ap.right));
    const ds = Math.sign(APPROACHES[destAp].lanes[NL - 1]);
    ap.lanes.forEach((coord, li) => {
      const sg = Math.sign(coord);
      lanes.push({
        id: ai * NL + li,
        ap: ai,
        road: ap.road,
        hx,
        hz,
        rx,
        rz,
        lat: Math.abs(coord),
        coord,
        cx: hx * (ARC0 - HALF) + rx * (CURB + R),
        cz: hz * (ARC0 - HALF) + rz * (CURB + R),
        inId,
        outId,
        conflict: ap.conflict,
        dest: destAp * NL + NL - 1,
        qIn: query(inId, coord - 1.5, coord + 1.5),
        qOut: query(outId, coord - 1.5, coord + 1.5),
        qTurn: query(inId, sg * 3.6, sg * 7.5),
        qYield: query(ap.conflict, ds * 1.5, ds * 7.1),
        turnLo: Math.min(sg * 3.9, sg * 7.5),
        turnHi: Math.max(sg * 3.9, sg * 7.5),
        yieldLo: Math.min(ds * 3.8, ds * 6.9),
        yieldHi: Math.max(ds * 3.8, ds * 6.9),
        pending: [],
      });
    });
  });

  const bands = {};
  for (const cw of CROSSWALKS) {
    bands[cw.id] = { alongX: cw.along === 'x', lo: cw.at - STREET.crosswalkWidth / 2, hi: cw.at + STREET.crosswalkWidth / 2 };
  }

  const paint = (hex, k = 0.5) => {
    const c = lin(hex, k);
    return [c.r, c.g, c.b];
  };
  const palette = {
    car: [0xb9bcc0, 0xb9bcc0, 0xd2d2cd, 0xd2d2cd, 0x7d8187, 0x7d8187, 0x3e4146, 0x3e4146, 0x17181a, 0x17181a, 0x8e1f1b, 0x1f3566, 0x2a4a3a, 0xa5936f, 0x6f3b22, 0x6c8fb3, 0x511624].map((h) => paint(h)),
    bus: [0xbdb49d, 0x9c3a2c, 0x2e5a84].map((h) => paint(h)),
    taxi: paint(0xd9a514, 0.6),
  };
  const schedule = buildSchedule(ctx.rng('traffic'), ctx.config, palette);
  const byStep = new Map();
  for (const e of schedule) {
    let list = byStep.get(e.step);
    if (!list) {
      list = [];
      byStep.set(e.step, list);
    }
    list.push(e);
  }

  const models = buildModels();
  const bodyMat = ctx.mat.std('street', {
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    capped: 0x09090a,
    shader: {
      vertexPars: 'attribute vec3 aTint;\nattribute vec4 aMat;\nvarying vec3 vTint;\nvarying vec3 vCut;\nvarying vec2 vRM;\n',
      vertex: '  vTint = mix( vec3( 1.0 ), aTint, aMat.x );\n  vCut = aTint * aMat.w;\n  vRM = aMat.yz;\n',
      fragmentPars: 'varying vec3 vTint;\nvarying vec3 vCut;\nvarying vec2 vRM;\n',
      surface: '  diffuseColor.rgb *= vTint;\n  roughnessFactor = vRM.x;\n  metalnessFactor = vRM.y;\n  totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.2, 0.075, 0.012 ) * ( 1.0 - 0.7 * max( normalize( vWNrm ).y, 0.0 ) );\n',
      final: '  if ( ! gl_FrontFacing ) gl_FragColor.rgb = vCut * vec3( 0.19, 0.125, 0.062 ) + vec3( 0.016, 0.011, 0.007 );\n',
    },
  });
  const bodies = models.bodies.map((m, i) => {
    const cap = i === 2 ? 24 : MAXV;
    const tint = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    tint.setUsage(DynamicDrawUsage);
    m.geometry.setAttribute('aTint', tint);
    const mesh = ctx.add(instanced(m.geometry, bodyMat, cap, false));
    return { mesh, tint, cap, lamps: m.lamps, n: 0 };
  });

  const lensMat = ctx.mat.glow({
    color: 0xffffff,
    shader: {
      vertexPars: 'attribute float aOmni;\nvarying float vLensFace;\n',
      vertex: '  vLensFace = max( max( normal.x, 0.0 ), aOmni );\n',
      fragmentPars: 'varying float vLensFace;\n',
      surface: '  diffuseColor.rgb *= mix( 0.07, 1.0, vLensFace );\n',
    },
  });
  const lensGeometry = lensBox();
  const lensOmni = new InstancedBufferAttribute(new Float32Array(MAXV * 8), 1);
  lensOmni.setUsage(DynamicDrawUsage);
  lensGeometry.setAttribute('aOmni', lensOmni);
  const lens = ctx.add(instanced(lensGeometry, lensMat, MAXV * 8, true));

  const poolMat = ctx.mat.additive({
    color: 0xffffff,
    glow: false,
    polygonOffset: 2,
    shader: {
      vertexPars: 'varying vec2 vPoolUv;\n',
      vertex: '  vPoolUv = uv;\n',
      fragmentPars: 'varying vec2 vPoolUv;\n',
      surface: `
  {
    float py = clamp( vPoolUv.y, 0.0, 1.0 );
    float ps = min( abs( vPoolUv.x - 0.5 ), 0.5 );
    float pl = ( ps - 0.075 * ( 1.0 - py ) ) / ( 0.085 + 0.15 * py );
    float pq = 1.0 - py;
    float pf = exp( - pl * pl ) * smoothstep( 0.0, 0.06, py ) * pq * sqrt( pq ) * ( 1.0 - smoothstep( 0.36, 0.5, ps ) );
    diffuseColor.rgb *= pf;
  }
`,
    },
  });
  const pool = ctx.add(instanced(flatQuad(0, 1), poolMat, MAXV * 2, true));
  pool.renderOrder = 1;

  const shadowMat = ctx.mat.unlit({
    color: 0x000000,
    transparent: true,
    depthWrite: false,
    polygonOffset: 2,
    shader: {
      vertexPars: 'varying vec2 vShadeUv;\n',
      vertex: '  vShadeUv = uv;\n',
      fragmentPars: 'varying vec2 vShadeUv;\n',
      final: '  { vec2 sq = abs( vShadeUv * 2.0 - 1.0 ); gl_FragColor.a *= ( 1.0 - smoothstep( 0.45, 1.0, sq.x ) ) * ( 1.0 - smoothstep( 0.74, 1.0, sq.y ) ) * 0.86; }\n',
    },
  });
  const shadow = ctx.add(instanced(flatQuad(-0.5, 0.5), shadowMat, MAXV, false));
  shadow.renderOrder = 2;

  const warm = kelvin(3000, 1);
  const peak = Math.max(warm.r, warm.g, warm.b);
  const enc = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  const tone = (level) => `rgb(${enc((warm.r / peak) * level)}, ${enc((warm.g / peak) * level)}, ${enc((warm.b / peak) * level)})`;
  const atlas = ctx.text.canvasTexture(ATLAS.w, ATLAS.h, (g) => drawAtlas(g, tone, ctx.rng('traffic').fork('atlas')));
  const litMat = ctx.mat.glow({ color: 0xffffff, intensity: 2.2, map: atlas });
  const sign = ctx.add(instanced(models.sign, litMat, 48, false));
  const busGlow = ctx.add(instanced(models.busGlow, litMat, 24, false));

  const HEAD = kelvin(3200, 14);
  const POOL = kelvin(3100, 0.14);
  const RED = TONE.signalRed.clone().setRGB(1, 0.02, 0.008);
  const AMBER = TONE.signalAmber;

  const cars = [];
  const prevLamp = { ew: null, ns: null };
  const busy = new Uint8Array(lanes.length);
  const queueNow = APPROACHES.map(() => 0);
  const fresh = (full) => ({ full, entered: 0, left: 0, deferred: 0, maxInsertDelay: 0, maxQueue: APPROACHES.map(() => 0), longestWait: APPROACHES.map(() => 0) });
  let cur = fresh(false);
  let last = null;
  let loops = 0;
  let crowd = null;
  let crowdOff = false;
  let stamp = 0;
  let nowStep = 0;
  let minGap = Infinity;
  let redRuns = 0;
  let drawn = 0;

  function occupied(q) {
    if (!crowd) return false;
    if (q.stamp !== stamp) {
      q.stamp = stamp;
      q.on = false;
      try {
        const r = crowd.crosswalk(q.id, q.lo, q.hi);
        q.on = !!r && r.count > 0;
      } catch (err) {
        crowd = null;
        crowdOff = true;
      }
    }
    return q.on;
  }

  const P = { x: 0, z: 0, dx: 1, dz: 0 };

  function at(L, turn, s, o) {
    if (!turn || s <= ARC0) {
      const u = s - HALF;
      o.x = L.hx * u + L.rx * L.lat;
      o.z = L.hz * u + L.rz * L.lat;
      o.dx = L.hx;
      o.dz = L.hz;
    } else if (s < ARC1) {
      const th = (s - ARC0) / R;
      const sn = Math.sin(th);
      const cs = Math.cos(th);
      o.x = L.cx + R * (L.hx * sn - L.rx * cs);
      o.z = L.cz + R * (L.hz * sn - L.rz * cs);
      o.dx = L.hx * cs + L.rx * sn;
      o.dz = L.hz * cs + L.rz * sn;
    } else {
      const u = s - ARC1;
      o.x = L.cx + R * L.hx + L.rx * u;
      o.z = L.cz + R * L.hz + L.rz * u;
      o.dx = L.rx;
      o.dz = L.rz;
    }
  }

  function settle(c) {
    const L = c.lane;
    if (!c.turn || c.s <= ARC0) {
      c.fpLane = L.id;
      c.fpS = c.s;
      c.fpR = c.s - c.half;
      c.fpV = c.v;
    } else if (c.s < LEAVE) {
      const th = (c.s - ARC0) / R;
      const sn = Math.sin(th);
      const cs = Math.cos(th);
      c.fpLane = L.id;
      c.fpS = ARC0 + R * sn;
      c.fpR = c.fpS - c.half * cs - c.wid * 0.5 * sn;
      c.fpV = c.v * cs;
    } else if (c.s < ARC1) {
      c.fpLane = -1;
      c.fpS = 0;
      c.fpR = 0;
      c.fpV = 0;
    } else {
      c.fpLane = L.dest;
      c.fpS = c.s + SHIFT;
      c.fpR = c.fpS - c.half;
      c.fpV = c.v;
    }
    at(L, c.turn, c.s, P);
    const ex = Math.abs(P.dx) * (c.half + 0.5) + Math.abs(P.dz) * c.wid * 0.5;
    const ez = Math.abs(P.dz) * (c.half + 0.5) + Math.abs(P.dx) * c.wid * 0.5;
    c.x0 = P.x - ex;
    c.x1 = P.x + ex;
    c.z0 = P.z - ez;
    c.z1 = P.z + ez;
  }

  function virtualAcc(c, free, front, point) {
    const d = point - front;
    const gap = Math.max(0.1, d + c.s0);
    const ss = c.s0 + Math.max(0, c.v * c.T + c.v * c.v * c.k);
    let acc = free - c.a * (ss / gap) * (ss / gap);
    if (d > 0) {
      const lim = -Math.max(c.b, (c.v * c.v) / (2 * d));
      if (acc < lim) acc = lim;
    }
    return acc;
  }

  function insert(e) {
    if (cars.length >= MAXV) return false;
    const p = IDM[e.type];
    const half = p.len / 2;
    const k = 1 / (2 * Math.sqrt(p.a * p.b));
    let rear = Infinity;
    let lv = 0;
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o.fpLane === e.lane && o.fpR < rear) {
        rear = o.fpR;
        lv = o.fpV;
      }
    }
    let v = p.v0;
    if (rear < Infinity) {
      const g = rear - half;
      if (g < p.s0 + 1) return false;
      const bq = p.T - k * lv;
      const root = (-bq + Math.sqrt(bq * bq + 4 * k * (g - p.s0))) / (2 * k);
      v = Math.max(0, Math.min(p.v0, root));
    }
    const c = {
      index: e.index,
      lane: lanes[e.lane],
      type: e.type,
      model: e.model,
      color: e.color,
      turn: e.turn,
      v0: p.v0,
      T: p.T,
      a: p.a,
      b: p.b,
      s0: p.s0,
      delta: p.delta,
      len: p.len,
      half,
      wid: p.wid,
      k,
      axle: 0.29 * p.len,
      sx: e.type === 'taxi' ? p.len / IDM.car.len : 1,
      sy: e.type === 'taxi' ? p.height / IDM.car.height : 1,
      end: e.turn ? END - SHIFT : END,
      s: 0,
      ps: 0,
      v,
      acc: 0,
      goY: false,
      yield: false,
      occ: false,
      held: false,
      brake: 0,
      pitch: 0,
      wait: 0,
      fpLane: e.lane,
      fpS: 0,
      fpR: 0,
      fpV: 0,
      x0: 0,
      x1: 0,
      z0: 0,
      z1: 0,
      lamps: models.bodies[e.model].lamps,
    };
    settle(c);
    cars.push(c);
    cur.entered++;
    return true;
  }

  function step(t, dt) {
    nowStep = ctx.time.step;
    const k = ((nowStep % LOOP) + LOOP) % LOOP;
    stamp++;
    if (!crowd && !crowdOff) crowd = ctx.service('crowd') || null;
    if (k === 0) {
      if (cur.full) {
        last = cur;
        loops++;
      }
      cur = fresh(true);
    }
    const sig = ctx.timetable.signalAt(k / RATE);
    for (let r = 0; r < ROADS.length; r++) {
      const road = ROADS[r];
      const lamp = sig[road];
      if (prevLamp[road] !== null && lamp !== prevLamp[road]) {
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          if (c.lane.road !== road) continue;
          if (lamp === 'Y') {
            const front = c.s + c.half;
            if (front <= SL || (c.v < 0.05 && front < SL + 1.1)) {
              const d = STOP - front;
              c.goY = d > 0 ? (c.v * c.v) / (2 * d) > c.b : c.v > 0.5;
            }
          } else if (lamp === 'G') {
            c.goY = false;
          }
        }
      }
      prevLamp[road] = lamp;
    }

    const n = cars.length;
    busy.fill(0);
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      if (c.turn && c.s < ARC1 && c.s + c.half > SL + 1.1) busy[c.lane.dest] = 1;
    }
    for (let i = 0; i < queueNow.length; i++) queueNow[i] = 0;

    for (let i = 0; i < n; i++) {
      const c = cars[i];
      const L = c.lane;
      const front = c.s + c.half;
      let gap = Infinity;
      let lead = null;
      let lv = 0;
      if (!c.turn || c.s < ARC0 + 2) {
        for (let j = 0; j < n; j++) {
          const o = cars[j];
          if (o.fpLane !== L.id || o === c || o.fpS <= c.s) continue;
          const g = o.fpR - front;
          if (g < gap) {
            gap = g;
            lead = o;
            lv = o.fpV;
          }
        }
      }
      if (c.turn) {
        const shifted = c.s + SHIFT;
        for (let j = 0; j < n; j++) {
          const o = cars[j];
          if (o.fpLane !== L.dest || o === c || o.fpS < MERGE || o.fpS <= shifted) continue;
          const g = o.fpR - SHIFT - front;
          if (g < gap) {
            gap = g;
            lead = o;
            lv = o.fpV;
          }
        }
      }
      if (lead !== null && gap < minGap) minGap = gap;

      let des = c.v0;
      if (c.turn && c.s < ARC1) {
        const d = ARC0 - front;
        des = d > 0 ? Math.min(c.v0, Math.sqrt(25 + 3 * d)) : 5;
      }
      let free = c.a * (1 - Math.pow(c.v / des, c.delta));
      if (free < -c.b) free = -c.b;
      let acc = free;
      if (lead !== null) {
        const g = gap < 0.1 ? 0.1 : gap;
        const ss = c.s0 + Math.max(0, c.v * c.T + c.v * (c.v - lv) * c.k);
        acc = free - c.a * (ss / g) * (ss / g);
      }

      const passed = front > SL && !(c.v < 0.05 && front < SL + 1.1);
      let held = false;
      if (!passed) {
        const lamp = sig[L.road];
        held = lamp === 'R' || (lamp === 'Y' && !c.goY);
        if (!held && lead !== null && lead.turn && lead.yield && lead.lane === L && lead.s < LEAVE) held = true;
        if (!held && !c.turn && busy[L.id] === 1) held = true;
        if (!held && crowd) held = c.turn ? occupied(L.qTurn) : occupied(L.qIn) || occupied(L.qOut);
        if (held) {
          const a2 = virtualAcc(c, free, front, STOP);
          if (a2 < acc) acc = a2;
        }
      }
      c.held = held;

      if (c.turn && front <= YIELD + 0.45) {
        const occ = occupied(L.qYield);
        if (occ && !c.occ) {
          const d = YIELD - front;
          c.yield = d > 0 ? (c.v * c.v) / (2 * d) <= 3.5 : c.v <= 0.5;
        }
        if (!occ) c.yield = false;
        c.occ = occ;
        if (c.yield) {
          const a3 = virtualAcc(c, free, front, YIELD);
          if (a3 < acc) acc = a3;
        }
      } else if (c.yield) {
        c.yield = false;
      }
      c.acc = acc;
    }

    for (let i = 0; i < n; i++) {
      const c = cars[i];
      const before = c.s + c.half;
      c.v += c.acc * dt;
      if (c.v < 0) c.v = 0;
      c.ps = c.s;
      c.s += c.v * dt;
      const front = c.s + c.half;
      if (before <= SL && front > SL && sig[c.lane.road] === 'R') redRuns++;
      const braking = c.acc < -0.35 || (c.v < 0.3 && c.acc <= 0.05) ? 1 : 0;
      c.brake += (braking - c.brake) * 0.22;
      const pitch = Math.max(-0.012, Math.min(0.012, c.acc * 0.005));
      c.pitch += (pitch - c.pitch) * 0.08;
      if (c.v < 0.5 && front <= SL + 1.1) {
        const ap = c.lane.ap;
        c.wait += dt;
        queueNow[ap]++;
        if (c.wait > cur.longestWait[ap]) cur.longestWait[ap] = c.wait;
      }
    }

    let w = 0;
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      if (c.s >= c.end) {
        cur.left++;
        continue;
      }
      settle(c);
      cars[w++] = c;
    }
    cars.length = w;

    const due = byStep.get(k);
    if (due) {
      for (let i = 0; i < due.length; i++) lanes[due[i].lane].pending.push({ e: due[i], at: nowStep, late: false });
    }
    for (let l = 0; l < lanes.length; l++) {
      const pending = lanes[l].pending;
      while (pending.length > 0) {
        const p = pending[0];
        if (!insert(p.e)) {
          if (!p.late) {
            p.late = true;
            cur.deferred++;
          }
          break;
        }
        const delay = (nowStep - p.at) / RATE;
        if (delay > cur.maxInsertDelay) cur.maxInsertDelay = delay;
        pending.shift();
      }
    }
    for (let i = 0; i < queueNow.length; i++) {
      if (queueNow[i] > cur.maxQueue[i]) cur.maxQueue[i] = queueNow[i];
    }
  }

  function blocked(id, lo, hi) {
    const B = bands[id];
    if (!B) return false;
    const a = lo === undefined ? -Infinity : lo;
    const b = hi === undefined ? Infinity : hi;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const L = c.lane;
      const front = c.s + c.half;
      const a0 = B.alongX ? c.x0 : c.z0;
      const a1 = B.alongX ? c.x1 : c.z1;
      const c0 = B.alongX ? c.z0 : c.x0;
      const c1 = B.alongX ? c.z1 : c.x1;
      if (a1 > a && a0 < b && c1 > B.lo && c0 < B.hi) {
        const waiting = c.turn && c.yield && L.conflict === id && front <= YIELD + 0.45;
        if (!waiting) return true;
      }
      if (c.v <= 0.05 || c.held) continue;
      const reach = 2 * c.v;
      if (c.turn) {
        if (L.inId === id && L.turnHi > a && L.turnLo < b) {
          const d = BAND_IN - front;
          if (d > 0 && d <= reach) return true;
        }
        if (L.conflict === id && !c.yield && L.yieldHi > a && L.yieldLo < b) {
          const d = YIELD + 0.5 - front;
          if (d > 0 && d <= reach) return true;
        }
      } else if (L.coord + c.wid * 0.5 > a && L.coord - c.wid * 0.5 < b) {
        if (L.inId === id) {
          const d = BAND_IN - front;
          if (d > 0 && d <= reach) return true;
        }
        if (L.outId === id) {
          const d = BAND_OUT - front;
          if (d > 0 && d <= reach) return true;
        }
      }
    }
    return false;
  }

  const lensM = lens.instanceMatrix.array;
  const lensC = lens.instanceColor.array;
  const lensO = lensOmni.array;
  const poolM = pool.instanceMatrix.array;
  const poolC = pool.instanceColor.array;
  const shadowM = shadow.instanceMatrix.array;
  const signM = sign.instanceMatrix.array;
  const busM = busGlow.instanceMatrix.array;
  let nl = 0;
  let np = 0;
  let Xx = 1;
  let Xy = 0;
  let Xz = 0;
  let Yx = 0;
  let Yy = 1;
  let Yz = 0;
  let Zx = 0;
  let Zz = 1;
  let PX = 0;
  let PZ = 0;
  let SX = 1;
  let SY = 1;

  function fade(x, z) {
    const fx = (EDGE - Math.abs(x)) / 1.5;
    const fz = (EDGE - Math.abs(z)) / 1.5;
    if (fx <= 0 || fz <= 0) return 0;
    return (fx > 1 ? 1 : fx) * (fz > 1 ? 1 : fz);
  }

  function lamp(def, side, color, gain, face, omni) {
    const lx = def[0] * SX;
    const ly = def[1] * SY;
    const lz = def[2] * side;
    const wx = PX + Xx * lx + Yx * ly + Zx * lz;
    const wy = Xy * lx + Yy * ly;
    const wz = PZ + Xz * lx + Yz * ly + Zz * lz;
    const f = fade(wx, wz) * gain;
    if (f <= 0 || nl >= MAXV * 8) return;
    if (face === 2) {
      const w = def[5] * side;
      const d = -def[3] * side;
      put(lensM, nl, Zx * w, 0, Zz * w, Yx * def[4], Yy * def[4], Yz * def[4], Xx * d, Xy * d, Xz * d, wx, wy, wz);
    } else {
      const w = def[3] * face;
      const d = def[5] * face;
      put(lensM, nl, Xx * w, Xy * w, Xz * w, Yx * def[4], Yy * def[4], Yz * def[4], Zx * d, 0, Zz * d, wx, wy, wz);
    }
    lensC[nl * 3] = color.r * f;
    lensC[nl * 3 + 1] = color.g * f;
    lensC[nl * 3 + 2] = color.b * f;
    lensO[nl] = omni;
    nl++;
  }

  function beam(ox, oz, dx, dz, length, width, color, gain, y) {
    const f = fade(ox, oz) * gain;
    if (f <= 0 || np >= MAXV * 2) return;
    put(poolM, np, dx * length, 0, dz * length, 0, 1, 0, -dz * width, 0, dx * width, ox, y, oz);
    poolC[np * 3] = color.r * f;
    poolC[np * 3 + 1] = color.g * f;
    poolC[np * 3 + 2] = color.b * f;
    np++;
  }

  function frame(t, dt, alpha) {
    const al = alpha === undefined ? 1 : alpha;
    const blink = ctx.time.step % BLINK < BLINK / 2;
    nl = 0;
    np = 0;
    let ns = 0;
    let ng = 0;
    let nw = 0;
    for (let m = 0; m < bodies.length; m++) bodies[m].n = 0;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const L = c.lane;
      const s = c.ps + (c.s - c.ps) * al;
      let dx;
      let dz;
      if (c.turn && s + c.axle > ARC0 && s - c.axle < ARC1) {
        at(L, true, s + c.axle, P);
        const fx = P.x;
        const fz = P.z;
        at(L, true, s - c.axle, P);
        PX = (fx + P.x) / 2;
        PZ = (fz + P.z) / 2;
        dx = fx - P.x;
        dz = fz - P.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d;
        dz /= d;
      } else {
        at(L, c.turn, s, P);
        PX = P.x;
        PZ = P.z;
        dx = P.dx;
        dz = P.dz;
      }
      const ex = Math.abs(dx) * c.half + Math.abs(dz) * c.wid * 0.5;
      const ez = Math.abs(dz) * c.half + Math.abs(dx) * c.wid * 0.5;
      if (PX - ex > EDGE || PX + ex < -EDGE || PZ - ez > EDGE || PZ + ez < -EDGE) continue;
      const B = bodies[c.model];
      if (B.n >= B.cap) continue;
      const cp = Math.cos(c.pitch);
      const sp = Math.sin(c.pitch);
      SX = c.sx;
      SY = c.sy;
      Xx = dx * cp;
      Xy = sp;
      Xz = dz * cp;
      Yx = -dx * sp;
      Yy = cp;
      Yz = -dz * sp;
      Zx = -dz;
      Zz = dx;
      const bi = B.n++;
      put(B.mesh.instanceMatrix.array, bi, Xx * SX, Xy * SX, Xz * SX, Yx * SY, Yy * SY, Yz * SY, Zx, 0, Zz, PX, 0, PZ);
      const tint = B.tint.array;
      tint[bi * 3] = c.color[0];
      tint[bi * 3 + 1] = c.color[1];
      tint[bi * 3 + 2] = c.color[2];
      if (c.type === 'taxi' && ng < 48 && Math.abs(PX) < EDGE + 0.2 && Math.abs(PZ) < EDGE + 0.2) put(signM, ng++, Xx * SX, Xy * SX, Xz * SX, Yx * SY, Yy * SY, Yz * SY, Zx, 0, Zz, PX, 0, PZ);
      if (c.model === 2 && nw < 24) put(busM, nw++, Xx, Xy, Xz, Yx, Yy, Yz, Zx, 0, Zz, PX, 0, PZ);
      if (ns < MAXV) {
        const sl = c.len + 0.8;
        const sw = c.wid + 0.9;
        put(shadowM, ns++, dx * sl, 0, dz * sl, 0, 1, 0, -dz * sw, 0, dx * sw, PX, 0.02, PZ);
      }
      const D = c.lamps;
      lamp(D.head, 1, HEAD, 1, 1, 0);
      lamp(D.head, -1, HEAD, 1, 1, 0);
      const red = 0.9 + 2.9 * c.brake;
      lamp(D.tail, 1, RED, red, -1, 0);
      lamp(D.tail, -1, RED, red, -1, 0);
      if (c.brake > 0.02) lamp(D.chmsl, 0, RED, 3.6 * c.brake, -1, 0);
      const reach = c.half - 0.3;
      if (c.turn && blink && s > ARC0 - 34 && s < ARC1 + 5) {
        lamp(D.indF, 1, AMBER, 12, 1, 1);
        lamp(D.indR, 1, AMBER, 12, -1, 1);
        lamp(D.side, 1, AMBER, 10, 2, 1);
        lamp(D.mirror, 1, AMBER, 10, 1, 1);
        const out = c.wid * 0.5 - 0.15;
        const cx = PX - dz * out;
        const cz = PZ + dx * out;
        beam(cx + dx * reach, cz + dz * reach, (dx - dz) * DIAG, (dz + dx) * DIAG, 3.2, 5.0, AMBER, 0.42, 0.19);
        beam(cx - dx * reach, cz - dz * reach, (-dx - dz) * DIAG, (-dz + dx) * DIAG, 3.2, 5.0, AMBER, 0.42, 0.19);
      }
      beam(PX + dx * reach, PZ + dz * reach, dx, dz, 12, 7, POOL, 1, 0.03);
      beam(PX - dx * reach, PZ - dz * reach, -dx, -dz, 3.4, 3.8, RED, 0.04 + 0.18 * c.brake, 0.03);
    }
    drawn = 0;
    for (let m = 0; m < bodies.length; m++) {
      const B = bodies[m];
      B.mesh.count = B.n;
      B.mesh.instanceMatrix.needsUpdate = true;
      B.tint.needsUpdate = true;
      drawn += B.n;
    }
    lens.count = nl;
    lens.instanceMatrix.needsUpdate = true;
    lens.instanceColor.needsUpdate = true;
    lensOmni.needsUpdate = true;
    pool.count = np;
    pool.instanceMatrix.needsUpdate = true;
    pool.instanceColor.needsUpdate = true;
    shadow.count = ns;
    shadow.instanceMatrix.needsUpdate = true;
    sign.count = ng;
    sign.instanceMatrix.needsUpdate = true;
    busGlow.count = nw;
    busGlow.instanceMatrix.needsUpdate = true;
  }

  function stats() {
    const src = last || cur;
    const named = (arr, digits) => Object.fromEntries(APPROACHES.map((ap, i) => [ap.id, Number(arr[i].toFixed(digits))]));
    let pending = 0;
    for (let l = 0; l < lanes.length; l++) pending += lanes[l].pending.length;
    return {
      alive: cars.length,
      drawn,
      entered: cur.entered,
      left: cur.left,
      queue: named(queueNow, 0),
      maxQueue: named(cur.maxQueue, 0),
      longestWait: named(cur.longestWait, 1),
      minGap: minGap === Infinity ? null : Number(minGap.toFixed(3)),
      deferred: src.deferred,
      maxInsertDelay: Number(src.maxInsertDelay.toFixed(3)),
      fullLoops: loops,
      lastLoop: last ? { entered: last.entered, left: last.left, maxQueue: named(last.maxQueue, 0), longestWait: named(last.longestWait, 1) } : null,
      redRuns,
      pending,
      scheduled: schedule.length,
      crowd: crowd ? 1 : 0,
    };
  }

  ctx.provide('traffic', {
    blocked,
    count: () => cars.length,
    vehicles: () => cars.map((c) => ({ i: c.index, lane: c.lane.id, s: c.s, v: c.v })),
  });

  return { step, frame, stats };
}
