import { DoubleSide, Group, Mesh } from 'three';
import { BLOCK, LINES, TRAIN } from '../config.js';
import { BULK, CEIL, LEAF, NOSE_LEN, PLUG, bakeInterior, buildBody, livery } from './trainsBody.js';
import { buildGear, coneGeometry, signTexture } from './trainsGear.js';

const CAP = 0x2a2f37;
const NAMES = { l1: 'Calder Wharf', l2: 'Mossbank Hill' };
const BEAM = { intensity: 520, cutoff: 42, angle: 0.75, penumbra: 0.8, drop: 0.06, height: 1.45, idle: 0.35 };
const CABIN = { intensity: 9, cutoff: 6.5, angle: 1.35, penumbra: 0.2 };
const CONE = {
  gain: 0.5,
  layers: [
    { length: 7.5, r0: 0.06, r1: 0.7, gain: 1 },
    { length: 13, r0: 0.1, r1: 1.9, gain: 0.42 },
  ],
};
const INTERIOR_GAIN = 0.85;
const FILL = {
  paint: 'totalEmissiveRadiance += diffuseColor.rgb * 0.045;\n',
  matte: 'totalEmissiveRadiance += diffuseColor.rgb * 0.07;\n',
};

const CONE_SHADER = {
  vertexPars: 'varying vec3 vConeN;\nvarying vec2 vConeT;\n',
  vertex: 'vConeN = normalize( mat3( modelMatrix ) * normal );\nvConeT = uv;\n',
  fragmentPars: 'varying vec3 vConeN;\nvarying vec2 vConeT;\nuniform float uConeGain;\n',
  final: '{\n  vec3 coneV = normalize( cameraPosition - vWPos );\n  float coneF = abs( dot( normalize( vConeN ), coneV ) );\n  float coneL = ( 1.0 - vConeT.x ) * ( 1.0 - vConeT.x ) * smoothstep( 0.0, 0.04, vConeT.x );\n  gl_FragColor.a *= coneF * coneF * coneF * coneL * vConeT.y * uConeGain;\n}\n',
};

function smooth(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function makeTrain(ctx, line) {
  const { mat, lights, palette, geo, timetable } = ctx;
  const B = () => new geo.Builder();
  const pal = livery(line, palette);
  const fx = line.axis === 'x' ? line.dir : 0;
  const fz = line.axis === 'z' ? line.dir : 0;
  const yaw = Math.atan2(-fz, fx);
  const toward = Math.sign(line.platEdge - line.track) || 1;
  const side = (line.axis === 'x' ? Math.cos(yaw) : Math.sin(yaw)) * toward >= 0 ? 1 : -1;
  const kit = {
    shell: B(), dark: B(), inner: B(), glass: B(), lamp: B(), sign: B(), doorLamp: B(),
    leafA: { shell: B(), inner: B(), glass: B() },
    leafB: { shell: B(), inner: B(), glass: B() },
    side,
    pal,
  };
  buildGear(kit, buildBody(kit));

  const fluoro = palette.kelvin(6500, 1);
  const amber = palette.TONE.signalAmber;
  const coneGain = { value: 0 };
  const paint = mat.std(line.zone, { vertexColors: true, roughness: 0.48, metalness: 0.25, capped: CAP, envIntensity: 0.7, shader: { surface: FILL.paint } });
  const matte = mat.std(line.zone, { vertexColors: true, roughness: 0.82, metalness: 0.15, capped: CAP, envIntensity: 0.5, shader: { surface: FILL.matte } });
  const lining = mat.unlit({ vertexColors: true, capped: CAP });
  const glazing = mat.glass(line.zone, { opacity: 0.15, color: 0xa9c4cf });
  const glow = mat.glow({ vertexColors: true });
  const sign = mat.glow({ map: signTexture(ctx, line, NAMES[line.id] || `Line ${line.name}`), intensity: 2.4 });
  const alarm = mat.glow({ color: 0x000000 });
  const cone = mat.additive({ color: fluoro, side: DoubleSide, shader: { ...CONE_SHADER, uniforms: { uConeGain: coneGain } } });

  const root = new Group();
  root.name = `train-${line.id}`;
  root.rotation.y = yaw;
  root.scale.setScalar(0);
  const leafA = new Group();
  const leafB = new Group();
  root.add(leafA, leafB);
  let triangles = 0;

  function mesh(source, material, parent, lit) {
    const geometry = source.isBufferGeometry ? source : source.vertexCount > 0 ? source.build() : null;
    if (!geometry) return null;
    if (lit) bakeInterior(geometry, fluoro, INTERIOR_GAIN);
    const m = new Mesh(geometry, material);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    triangles += geometry.attributes.position.count / 3;
    parent.add(m);
    return m;
  }

  mesh(kit.shell, paint, root);
  mesh(kit.dark, matte, root);
  mesh(kit.inner, lining, root, true);
  mesh(kit.glass, glazing, root);
  mesh(kit.lamp, glow, root);
  mesh(kit.sign, sign, root);
  mesh(kit.doorLamp, alarm, root);
  mesh(coneGeometry(CONE.layers), cone, root);
  for (const [leaf, group] of [[kit.leafA, leafA], [kit.leafB, leafB]]) {
    mesh(leaf.shell, paint, group);
    mesh(leaf.inner, lining, group, true);
    mesh(leaf.glass, glazing, group);
  }
  ctx.add(root);

  const cabin = TRAIN.carCenters.map((c, i) => lights.add({
    zone: line.zone,
    position: [0, line.rail, 0],
    color: fluoro,
    intensity: 0,
    cutoff: CABIN.cutoff,
    direction: [0, -1, 0],
    angle: CABIN.angle,
    penumbra: CABIN.penumbra,
    priority: true,
    name: `train ${line.id} car ${i}`,
  }));
  const tilt = Math.hypot(1, BEAM.drop);
  const beam = lights.add({
    zone: line.zone,
    position: [0, line.rail, 0],
    color: fluoro,
    intensity: 0,
    cutoff: BEAM.cutoff,
    direction: [fx / tilt, -BEAM.drop / tilt, fz / tilt],
    angle: BEAM.angle,
    penumbra: BEAM.penumbra,
    priority: true,
    name: `train ${line.id} headlight`,
  });

  const doorTimes = timetable.doorWindow(line.id);
  const noseAt = BULK + NOSE_LEN;
  const view = { present: false, phase: 'away', s: 0, v: 0, doors: 0 };

  function park() {
    if (!view.present && root.scale.x === 0) return;
    view.present = false;
    view.phase = 'away';
    root.scale.setScalar(0);
    for (const l of cabin) l.intensity = 0;
    beam.intensity = 0;
    coneGain.value = 0;
    alarm.color.setRGB(0, 0, 0);
  }

  function update(t) {
    const s = timetable.trainAt(line.id, t);
    if (!s.present) {
      park();
      return;
    }
    view.present = true;
    view.phase = s.phase;
    view.s = s.s;
    view.v = s.v;
    view.doors = s.doors;
    const cx = line.axis === 'x' ? s.pos : line.track;
    const cz = line.axis === 'x' ? line.track : s.pos;
    root.position.set(cx, line.rail, cz);
    root.scale.setScalar(1);
    const slide = LEAF * 0.97 * Math.max(0, (s.doors - 0.1) / 0.9);
    const plug = kit.side * PLUG * Math.min(1, s.doors / 0.14);
    leafA.position.set(-slide, 0, plug);
    leafB.position.set(slide, 0, plug);

    const edge = smooth((70 - Math.abs(s.s)) / 8);
    const drive = BEAM.idle + (1 - BEAM.idle) * smooth(s.v / 5);
    for (let i = 0; i < cabin.length; i++) {
      const c = TRAIN.carCenters[i];
      cabin[i].position.set(cx + fx * c, line.rail + CEIL - 0.07, cz + fz * c);
      cabin[i].intensity = CABIN.intensity * edge;
    }
    const ahead = noseAt + 0.15;
    beam.position.set(cx + fx * ahead, line.rail + BEAM.height, cz + fz * ahead);
    beam.intensity = BEAM.intensity * edge * drive;
    const lens = Math.abs(s.pos + line.dir * noseAt) - BLOCK.half;
    coneGain.value = CONE.gain * edge * drive * (1 - smooth(lens / 6));

    const closing = s.u > doorTimes.close;
    const blink = timetable.mod(timetable.mod(t, ctx.T) * 2.5, 1) < 0.5;
    const lit = s.doors > 0.02 && (!closing || blink);
    alarm.color.copy(amber).multiplyScalar(lit ? 7 : 0.02);
  }

  return { id: line.id, update, view, triangles: () => triangles };
}

export default async function trains(ctx) {
  const fleet = Object.values(LINES).map((line) => makeTrain(ctx, line));
  return {
    frame(t) {
      for (const train of fleet) train.update(t);
    },
    stats() {
      const out = { triangles: 0 };
      for (const train of fleet) {
        const v = train.view;
        out.triangles += train.triangles();
        out[train.id] = v.present ? `${v.phase} s=${v.s.toFixed(1)} v=${v.v.toFixed(1)} doors=${v.doors.toFixed(2)}` : 'away';
      }
      return out;
    },
  };
}
