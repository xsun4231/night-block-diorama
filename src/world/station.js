import { CircleGeometry, Group, InstancedMesh, Mesh, Object3D } from 'three';
import { BANKS, LEVEL, LINES, TAN_S, TRAIN, VOIDS } from '../config.js';
import { KIND, createFinishes } from './stationFinish.js';
import { createKit } from './stationKit.js';
import { SIDING, buildLine } from './stationTrack.js';
import { buildHalls } from './stationHalls.js';

const R_CONC = ['concF', 'concR', 'stairA', 'stairB'];
const R_L1 = ['l1plat', 'l1track', 'l1tunnel', 'l1well'];
const R_L2 = ['l2hall', 'l2low', 'l2track', 'l2tunnel', 'l2well'];
const OPEN = ['concourse', 'street'];
const FAR = 24.0;
const INLAY = 0x4b4f55;

export default async function station(ctx) {
  const { mat, palette, timetable } = ctx;
  const finish = createFinishes(ctx);
  const kit = createKit(ctx);
  const group = new Group();
  group.name = 'station';
  const l1 = LINES.l1;
  const l2 = LINES.l2;

  const floorOf = (zone, rooms) => finish(zone, rooms, { kind: KIND.floor, color: 0x9b9fa3, dado: INLAY, tile: [0.6, 0.6, 4.8, 0.12], roughness: 0.4 });
  const ceilOf = (zone, rooms, axis) => finish(zone, rooms, { kind: KIND.ceil, color: 0x3c4044, axis, roughness: 0.9 });
  const wallOf = (zone, rooms, o) => finish(zone, rooms, { kind: KIND.wall, color: 0xd2d8dc, dado: 0x98a1a8, tile: [0.3, 0.15, 4.8, 4000], roughness: 0.25, ...o });
  const plainOf = (zone, rooms, color) => finish(zone, rooms, { kind: KIND.plain, color, roughness: 0.88 });
  const tunnelOf = (zone, rooms, L, ceilY) => finish(zone, rooms, { kind: KIND.tunnel, color: 0x7a7c7e, floorY: L.rail, ceilY, axis: L.axis, far: FAR, track: L.track, siding: SIDING, envIntensity: 0.25, roughness: 0.93 });

  const twin = [1.05, 1.17, 1.21, 1.33];
  const concFloor = floorOf('concourse', R_CONC);
  const concWall = wallOf('concourse', R_CONC, { floorY: LEVEL.conc.floor, ceilY: LEVEL.conc.ceil, bands: twin, accent: l1.color, accentB: l2.color, topZone: 1.0 });
  const stairFloor = floorOf(OPEN, R_CONC);
  const stairSlope = plainOf(OPEN, R_CONC, 0x6c6f73);
  const stairWall = (b) => wallOf(OPEN, R_CONC, { floorY: b.topY, bands: twin, accent: l1.color, accentB: l2.color, axis: b.axis, slope: [b.topA, TAN_S, b.botY, 1] });

  const l1Floor = floorOf('line1', R_L1);
  const l1Ceil = ceilOf('line1', R_L1, 'x');
  const l1Wall = wallOf('line1', R_L1, { floorY: l1.plat, ceilY: LEVEL.l1.ceil, bands: [1.05, 1.3, 3.8, 4.2], accent: l1.color, accentB: l1.color, topZone: 0.55 });
  const l1Raw = tunnelOf('line1', R_L1, l1, LEVEL.l1.tunnelCeil);

  const l2Floor = floorOf('line2', R_L2);
  const l2Ceil = ceilOf('line2', R_L2, 'z');
  const l2Bands = { floorY: l2.plat, bands: [1.05, 1.3, 3.5, 3.7], accent: l2.color, accentB: l2.color, tile: [0.6, 0.3, 4.8, 3.5] };
  const l2Wall = wallOf('line2', R_L2, { ...l2Bands, ceilY: LEVEL.l2.ceil, topZone: 1.2 });
  const l2LowWall = wallOf('line2', R_L2, { ...l2Bands, ceilY: LEVEL.l2.lowCeil, topZone: 0.6 });
  const l2Raw = tunnelOf('line2', R_L2, l2, LEVEL.l2.tunnelCeil);

  const shellMats = {
    concF: [concFloor, ceilOf('concourse', R_CONC, 'x'), concWall, concWall],
    concR: [concFloor, ceilOf('concourse', R_CONC, 'z'), concWall, concWall],
    stairA: [stairFloor, stairSlope, stairWall(BANKS.A), stairSlope],
    stairB: [stairFloor, stairSlope, stairWall(BANKS.B), stairSlope],
    l1plat: [l1Floor, l1Ceil, l1Wall, l1Wall],
    l1track: l1Raw,
    l1tunnel: l1Raw,
    l1well: plainOf('line1', R_L1, 0x7b7f84),
    l2hall: [l2Floor, l2Ceil, l2Wall, l2Wall],
    l2low: [l2Floor, l2Ceil, l2LowWall, l2LowWall],
    l2track: l2Raw,
    l2tunnel: l2Raw,
    l2well: plainOf('line2', R_L2, 0x7b7f84),
  };

  let shells = 0;
  for (const v of VOIDS) {
    const m = shellMats[v.id] || plainOf(v.zone, v.zone === 'line1' ? R_L1 : v.zone === 'line2' ? R_L2 : R_CONC, 0x7b7f84);
    const mesh = new Mesh(ctx.voids.shellGeometry(v.id), m);
    mesh.name = `shell-${v.id}`;
    group.add(mesh);
    shells++;
  }

  const sig1 = buildLine(ctx, kit, l1, { end: -17.9, far: FAR, ceil: LEVEL.l1.tunnelCeil, cab: true });
  const sig2 = buildLine(ctx, kit, l2, { end: -16.9, far: FAR, ceil: LEVEL.l2.tunnelCeil, cab: false });
  const lightCount = buildHalls(ctx, kit);

  const zoneOf = { concourse: 'concourse', stairs: OPEN, line1: 'line1', line1t: 'line1', line2: 'line2', line2t: 'line2' };
  const tileOf = { line1: l1Wall, line2: l2Wall };
  function materialFor(name) {
    if (name === 'glow') return mat.glow({ vertexColors: true });
    if (name === 'dark') return mat.unlit({ vertexColors: true, capped: true });
    const [set, kind] = name.split('.');
    if (kind === 'tile') return tileOf[set];
    const envIntensity = set === 'line1t' || set === 'line2t' ? 0.25 : undefined;
    if (kind === 'steel') return mat.std(zoneOf[set], { vertexColors: true, roughness: 0.36, metalness: 0.85, capped: true, envIntensity });
    return mat.std(zoneOf[set], { vertexColors: true, roughness: 0.8, capped: true, envIntensity });
  }

  let triangles = 0;
  for (const [name, b] of kit.builders) {
    if (b.vertexCount === 0) continue;
    const mesh = new Mesh(b.build(), materialFor(name));
    mesh.name = `station-${name}`;
    triangles += b.vertexCount / 3;
    group.add(mesh);
  }

  const lines = [{ L: l1, sig: sig1 }, { L: l2, sig: sig2 }];
  const lampMesh = new InstancedMesh(new CircleGeometry(0.075, 14), mat.glow({ color: 0xffffff }), 8);
  lampMesh.name = 'station-signals';
  lampMesh.frustumCulled = false;
  const dummy = new Object3D();
  lines.forEach((ln, i) => {
    ln.sig.lamps.forEach((p, j) => {
      if (ln.L.axis === 'z') {
        dummy.position.set(p.l, p.y, p.a);
        dummy.rotation.set(0, Math.PI, 0);
      } else {
        dummy.position.set(p.a, p.y, p.l);
        dummy.rotation.set(0, -Math.PI / 2, 0);
      }
      dummy.updateMatrix();
      lampMesh.setMatrixAt(i * 4 + j, dummy.matrix);
    });
  });
  lampMesh.instanceMatrix.needsUpdate = true;
  group.add(lampMesh);

  const RED = palette.TONE.signalRed.clone().multiplyScalar(7);
  const GREEN = palette.TONE.signalGreen.clone().multiplyScalar(5);
  const RED_OFF = palette.TONE.signalRed.clone().multiplyScalar(0.05);
  const GREEN_OFF = palette.TONE.signalGreen.clone().multiplyScalar(0.04);
  let shown = -1;

  function signals(t) {
    let key = 0;
    for (let i = 0; i < 2; i++) {
      const { L, sig } = lines[i];
      const tr = timetable.trainAt(L.id, t);
      const front = tr.pos + L.dir * TRAIN.length * 0.5;
      const before = (a) => (a - front) * L.dir > 0;
      const arrive = tr.phase === 'arriving' && tr.u > -22 && before(sig.arrival);
      const depart = (tr.phase === 'dwell' && tr.u > L.dwell - 3) || (tr.phase === 'departing' && before(sig.starter));
      if (arrive) key |= 1 << (i * 2);
      if (depart) key |= 2 << (i * 2);
    }
    if (key === shown) return;
    shown = key;
    for (let i = 0; i < 2; i++) {
      const arrive = (key >> (i * 2)) & 1;
      const depart = (key >> (i * 2)) & 2;
      lampMesh.setColorAt(i * 4, arrive ? RED_OFF : RED);
      lampMesh.setColorAt(i * 4 + 1, arrive ? GREEN : GREEN_OFF);
      lampMesh.setColorAt(i * 4 + 2, depart ? RED_OFF : RED);
      lampMesh.setColorAt(i * 4 + 3, depart ? GREEN : GREEN_OFF);
    }
    lampMesh.instanceColor.needsUpdate = true;
  }

  signals(0);
  ctx.add(group, { freeze: true });

  return {
    frame(t) {
      signals(t);
    },
    stats() {
      return { shells, meshes: group.children.length, triangles: Math.round(triangles), lights: lightCount, signals: shown };
    },
  };
}
