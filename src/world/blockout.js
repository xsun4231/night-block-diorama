import { BoxGeometry, Group, Mesh } from 'three';
import { BLOCK, LEVEL, LINES, SIGNAL_POLES, STREET, STREET_LAMPS, VOIDS, lampHead, mastHead, walkY } from '../config.js';
import { shellGeometry, voidById } from '../core/voids.js';

export default async function blockout(ctx) {
  const { mat, lights, palette, geo } = ctx;
  const needStation = !ctx.modules.has('world/station');
  const needStreet = !ctx.modules.has('world/street');
  const needSignals = !ctx.modules.has('sim/signals');
  const test = ctx.debug.has('blockout');
  if (!needStation && !needStreet && !needSignals && !test) return {};

  const group = new Group();
  group.name = 'blockout';
  const O = BLOCK.over;
  const R = STREET.roadHalf;
  const C = STREET.curb;
  const lampGeo = new BoxGeometry(1, 1, 1);

  function lamp(zone, x, y, z, color, intensity, cutoff, size, spot) {
    lights.add({ zone, position: [x, y, z], color, intensity, cutoff, name: 'blockout', ...spot });
    const m = new Mesh(lampGeo, mat.glow({ color, intensity: 9 }));
    m.position.set(x, y, z);
    m.scale.set(size[0], size[1], size[2]);
    ctx.bloom(m);
    group.add(m);
  }

  function head(p, o) {
    lamp('street', p[0], p[1], p[2], palette.TONE.sodium, o.intensity, o.cutoff, [0.5, 0.12, 0.5], { direction: [0, -1, 0], angle: o.angle, penumbra: o.penumbra });
  }

  if (needStreet) {
    const b = new geo.Builder();
    const asphalt = palette.TONE.asphalt;
    const paving = palette.lin(0x5d5f63);
    const up = [0, 1, 0];
    const r = STREET.curbReturn;
    const K = R + r;
    const SEG = 16;
    const RINGS = 6;
    const STEP = 0.15;
    const top = K - (r - RINGS * STEP);
    b.flat(geo.rectXZ(-R, -R, R, R), 0, { color: asphalt });
    for (const q of [-1, 1]) {
      b.flat(geo.rectXZ(q * R, -R, q * K, R), 0, { color: asphalt });
      b.flat(geo.rectXZ(q * K, -R, q * O, R), 0, { color: asphalt });
      b.flat(geo.rectXZ(-R, q * R, R, q * K), 0, { color: asphalt });
      b.flat(geo.rectXZ(-R, q * K, R, q * O), 0, { color: asphalt });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const at = (rho, i) => {
          const th = (i / SEG) * Math.PI * 0.5;
          const x = sx * (K - rho * (i === SEG ? 0 : Math.cos(th)));
          const z = sz * (K - rho * Math.sin(th));
          return [x, walkY(x, z), z];
        };
        const corner = [sx * R, 0, sz * R];
        const centre = [sx * K, C, sz * K];
        for (let i = 0; i < SEG; i++) {
          b.tri(corner, at(r, i), at(r, i + 1), asphalt, up);
          for (let j = 0; j < RINGS; j++) {
            const r0 = r - j * STEP;
            const r1 = r - (j + 1) * STEP;
            b.quad(at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i), { color: paving, normal: up });
          }
          b.tri(centre, at(r - RINGS * STEP, i), at(r - RINGS * STEP, i + 1), paving, up);
        }
        for (let j = 0; j < RINGS; j++) {
          const r0 = r - j * STEP;
          const r1 = r - (j + 1) * STEP;
          b.tri([sx * K, C, sz * R], at(r0, SEG), at(r1, SEG), paving, [-sx, 0, 0]);
          b.tri([sx * R, C, sz * K], at(r0, 0), at(r1, 0), paving, [0, 0, -sz]);
        }
        b.quad([sx * K, 0, sz * R], [sx * O, 0, sz * R], [sx * O, C, sz * R], [sx * K, C, sz * R], { color: paving, normal: [0, 0, -sz] });
        b.quad([sx * R, 0, sz * K], [sx * R, 0, sz * O], [sx * R, C, sz * O], [sx * R, C, sz * K], { color: paving, normal: [-sx, 0, 0] });
        for (const [u0, w0, u1, w1] of [[K, R, O, top], [K, top, O, K], [R, K, top, O], [top, K, K, O]]) {
          b.quad([sx * u0, C, sz * w0], [sx * u1, C, sz * w0], [sx * u1, C, sz * w1], [sx * u0, C, sz * w1], { color: paving, normal: up });
        }
      }
    }
    const a = voidById('stairA');
    const s = voidById('stairB');
    b.flat(geo.rectXZ(K, K, O, O), C, { color: paving });
    b.flat(geo.rectXZ(-O, -O, -K, -K), C, { color: paving });
    b.flat([[-O, K], [-K, K], [-K, O], [a.max[0], O], [a.max[0], a.min[2]], [a.min[0], a.min[2]], [a.min[0], O], [-O, O]], C, { color: paving });
    b.flat([[K, -O], [O, -O], [O, s.min[2]], [s.min[0], s.min[2]], [s.min[0], s.max[2]], [O, s.max[2]], [O, -K], [K, -K]], C, { color: paving });
    const ground = new Mesh(b.build(), mat.std('street', { vertexColors: true, roughness: 0.92 }));
    group.add(ground);
    for (const l of STREET_LAMPS) head(lampHead(l), STREET.lamp);
  }

  if (needSignals) {
    for (const p of SIGNAL_POLES) if (p.kind === 'mast') head(mastHead(p), STREET.mastLight);
  }

  if (needStation) {
    const tones = { floor: 0x9b9fa3, ceil: 0x4d5257, wall: 0xc4cbd0, slope: 0x7e8388 };
    for (const v of VOIDS) {
      const materials = ['floor', 'ceil', 'wall', 'slope'].map((kind) => mat.std(v.open ? [v.zone, 'street'] : v.zone, { color: tones[kind], roughness: kind === 'wall' ? 0.45 : 0.8 }));
      const shell = new Mesh(shellGeometry(v.id), materials);
      shell.name = `shell-${v.id}`;
      group.add(shell);
    }
    const fluoro = palette.TONE.fluoro;
    const cy = LEVEL.conc.ceil - 0.25;
    for (let x = -14; x <= 30; x += 8) lamp('concourse', x, cy, 28.9, fluoro, 26, 13, [2.4, 0.08, 0.3]);
    for (let z = -14; z <= 30; z += 8) lamp('concourse', 28.9, cy, z, fluoro, 26, 13, [0.3, 0.08, 2.4]);
    for (let x = -15.5; x <= 28.5; x += 5.5) lamp('line1', x, LEVEL.l1.ceil - 0.3, 28.4, fluoro, 70, 16, [2.6, 0.08, 0.3]);
    for (let z = -13.5; z <= -1.5; z += 6) lamp('line2', 29.6, LEVEL.l2.ceil - 0.4, z, fluoro, 320, 30, [0.3, 0.08, 2.6], { direction: [0, -1, 0], angle: 0.5, penumbra: 0.5 });
    for (let z = 4.5; z <= 22.5; z += 6) lamp('line2', 28.4, LEVEL.l2.ceil - 0.4, z, fluoro, 320, 30, [0.3, 0.08, 2.6], { direction: [0, -1, 0], angle: 0.5, penumbra: 0.5 });
    for (const z of [25.6, 29.9]) lamp('line2', 29.5, LEVEL.l2.lowCeil - 0.3, z, fluoro, 60, 15, [0.3, 0.08, 2.2]);
  }

  if (test) {
    const l1 = LINES.l1;
    const body = new Mesh(new BoxGeometry(30, 2.75, 2.8), mat.std('line1', { color: 0xd9dde1, metalness: 0.7, roughness: 0.32, capped: 0x16181c }));
    body.position.set(26, l1.rail + 0.35 + 1.375, l1.track);
    group.add(body);
    const l2 = LINES.l2;
    const other = new Mesh(new BoxGeometry(2.8, 2.75, 30), mat.std('line2', { color: 0xd9dde1, metalness: 0.7, roughness: 0.32, capped: 0x16181c }));
    other.position.set(l2.track, l2.rail + 0.35 + 1.375, 26);
    group.add(other);
  }

  ctx.freeze(group);
  ctx.add(group);
  return {
    stats() {
      return { station: needStation, street: needStreet, signals: needSignals, test };
    },
  };
}
