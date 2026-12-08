import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh } from 'three';
import { ESC, LEVEL } from '../config.js';
import { SPROCKET_Q, bankFrame, buildBank, buildHousing, buildUnit, sprocketGeometry, writer } from './escalatorsParts.js';
import { signTexture, stepGeometry } from './escalatorsSteps.js';

const SETS = [
  { banks: ['A', 'B'], zones: ['concourse', 'street'], glass: ['concourse', 'street'] },
  { banks: ['L1'], zones: ['line1', 'concourse'], glass: 'line1' },
  { banks: ['L2'], zones: ['line2', 'concourse'], glass: 'line2' },
];

const HOUSINGS = [
  { bank: 'A', zone: 'line1', room: 'l1plat', ceil: LEVEL.l1.ceil },
  { bank: 'B', zone: 'line2', room: 'l2hall', ceil: LEVEL.l2.ceil },
];

const SURFACE = `
  float escX = vEscPbr.x - 100.0;
  float escW = fwidth( vEscPbr.x ) * 3.75 + 0.002;
  float escLiner = 0.0;
  if ( escX > - 90.0 ) {
    float escD = abs( fract( ( escX - uEscBelt ) / 0.4 ) - 0.5 );
    float escM = ( 1.0 - smoothstep( 0.1 - escW, 0.1 + escW, escD ) ) * smoothstep( 0.2, 0.5, vEscPbr.y );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.43, 0.08 ), escM );
    metalnessFactor = 0.0;
    roughnessFactor = 0.55;
  } else {
    metalnessFactor = vEscPbr.x;
    roughnessFactor = min( vEscPbr.y, 1.0 );
    escLiner = step( 1.5, vEscPbr.y );
  }
`;

const FINAL = `
  gl_FragColor.rgb = mix( gl_FragColor.rgb, min( gl_FragColor.rgb, vec3( 0.010, 0.012, 0.015 ) ), escLiner );
`;

const IDENTITY = new Matrix4();

function single(geometry, material, name) {
  const mesh = new InstancedMesh(geometry, material, 1);
  mesh.setMatrixAt(0, IDENTITY);
  mesh.name = name;
  return mesh;
}

export default async function escalators(ctx) {
  const { mat, geo, palette, text, timetable } = ctx;
  const paths = ctx.escalators;
  const beltPhase = { value: 0 };
  const hook = {
    uniforms: { uEscBelt: beltPhase },
    vertexPars: 'varying vec2 vEscPbr;',
    vertex: 'vEscPbr = uv;',
    fragmentPars: 'varying vec2 vEscPbr;\nuniform float uEscBelt;',
    surface: SURFACE,
    final: FINAL,
  };
  const solid = (zone) => mat.std(zone, { vertexColors: true, shader: hook });

  const fixed = new Group();
  fixed.name = 'escalators';
  const moving = new Group();
  moving.name = 'escalator-steps';
  const glowB = new geo.Builder();
  const signB = new geo.Builder();
  const led = { color: palette.kelvin(6500, 2.6), metal: 0, rough: 1 };
  const signColor = palette.lin(0xffffff, 2);
  const comb = { color: palette.lin(0x38ff86, 2.2), metal: 0, rough: 1 };
  const stepGeo = stepGeometry(geo.Builder);
  const sets = [];
  const pairs = {};
  const solids = {};
  let total = 0;

  for (const set of SETS) {
    const solidB = new geo.Builder();
    const glassB = new geo.Builder();
    const units = [];
    for (const id of set.banks) {
      const pair = [paths[`${id}_down`], paths[`${id}_up`]].sort((a, b) => a.spec.lane - b.spec.lane);
      pairs[id] = pair;
      const F = bankFrame(pair[0].spec);
      const out = { solid: writer(solidB, F), glass: writer(glassB, F), glow: writer(glowB, F), sign: writer(signB, F), led, comb, signColor };
      for (const E of pair) {
        buildUnit(E, out);
        const s = E.spec;
        units.push({ E, ax: s.axis === 'x' ? s.sign : 0, az: s.axis === 'z' ? s.sign : 0 });
      }
      buildBank(pair[0], pair[1], out);
    }
    const label = set.banks.join('-');
    const material = solid(set.zones);
    for (const id of set.banks) solids[id] = material;
    fixed.add(single(solidB.build(), material, `escalator-body-${label}`));
    const glass = new Mesh(glassB.build(), mat.glass(set.glass, { opacity: 0.2, color: 0xb9d2dc }));
    glass.name = `escalator-glass-${label}`;
    fixed.add(glass);
    const count = units.reduce((n, u) => n + u.E.N, 0);
    total += count;
    const steps = new InstancedMesh(stepGeo, material, count);
    steps.name = `escalator-steps-${label}`;
    steps.instanceMatrix.setUsage(DynamicDrawUsage);
    steps.frustumCulled = false;
    moving.add(steps);
    sets.push({ units, steps });
  }

  const wheelGeo = sprocketGeometry(geo.Builder);
  const wheels = [];
  const addWheel = (E, end, material) => {
    const s = E.spec;
    const h = end < 0 ? E.hStart - ESC.tail : E.hEnd + ESC.tail;
    const y = (end < 0 ? s.topY : s.botY) - E.r;
    const p = bankFrame(s).pt(h, y, s.lane + SPROCKET_Q);
    const ax = s.axis === 'x' ? s.sign : 0;
    const az = s.axis === 'z' ? s.sign : 0;
    const mesh = single(wheelGeo, material, `escalator-sprocket-${E.id}`);
    mesh.position.set(p[0], p[1], p[2]);
    mesh.rotation.set(0, Math.atan2(-az, ax), 0);
    moving.add(mesh);
    wheels.push({ mesh, E, end });
  };

  for (const hs of HOUSINGS) {
    const pair = pairs[hs.bank];
    const s = pair[0].spec;
    const room = ctx.voids.voidById(hs.room);
    const h0 = (room.min[s.axis === 'x' ? 0 : 2] - s.topA) * s.sign;
    const b = new geo.Builder();
    buildHousing(writer(b, bankFrame(s)), pair[0], pair[1], h0, hs.ceil);
    const material = solid(hs.zone);
    fixed.add(single(b.build(), material, `escalator-housing-${hs.bank}`));
    addWheel(pair[1], 1, material);
  }
  addWheel(pairs.L1[1], -1, solids.L1);
  addWheel(pairs.L2[1], -1, solids.L2);

  const glow = new Mesh(glowB.build(), mat.glow({ vertexColors: true }));
  glow.name = 'escalator-skirt-lights';
  fixed.add(glow);
  const signs = new Mesh(signB.build(), mat.glow({ map: signTexture(text), vertexColors: true }));
  signs.name = 'escalator-direction-signs';
  fixed.add(signs);

  ctx.add(fixed, { freeze: true });
  ctx.add(moving);

  const tmp = { x: 0, y: 0, z: 0, ang: 0, visible: true, turn: 0, h: 0 };

  function frame(t) {
    const tl = timetable.mod(t, ctx.T);
    for (const set of sets) {
      const arr = set.steps.instanceMatrix.array;
      let o = 0;
      for (const unit of set.units) {
        const E = unit.E;
        const ax = unit.ax;
        const az = unit.az;
        for (let k = 0; k < E.N; k++) {
          E.world(E.stepU(k, tl), tmp);
          let c = 1;
          let s = 0;
          if (!tmp.visible) {
            const th = tmp.turn + tmp.ang;
            if (th !== 0) {
              c = Math.cos(th);
              s = Math.sin(th);
            }
          }
          arr[o] = ax * c;
          arr[o + 1] = -s;
          arr[o + 2] = az * c;
          arr[o + 3] = 0;
          arr[o + 4] = ax * s;
          arr[o + 5] = c;
          arr[o + 6] = az * s;
          arr[o + 7] = 0;
          arr[o + 8] = -az;
          arr[o + 9] = 0;
          arr[o + 10] = ax;
          arr[o + 11] = 0;
          arr[o + 12] = tmp.x;
          arr[o + 13] = tmp.y;
          arr[o + 14] = tmp.z;
          arr[o + 15] = 1;
          o += 16;
        }
      }
      set.steps.instanceMatrix.needsUpdate = true;
    }
    const phase = timetable.mod(ESC.speed * tl, ESC.pitch);
    beltPhase.value = phase;
    for (const w of wheels) {
      const E = w.E;
      const th = w.end > 0
        ? (0.5 * E.p - E.Lv - ESC.tail + E.dirSign * phase) / E.r
        : Math.PI + (0.5 * E.p + E.dirSign * phase - (E.L - ESC.tail - Math.PI * E.r)) / E.r;
      w.mesh.rotation.z = -th;
    }
  }

  frame(0);

  return {
    frame,
    stats() {
      return { units: Object.keys(paths).length, steps: total, sprockets: wheels.length };
    },
  };
}
