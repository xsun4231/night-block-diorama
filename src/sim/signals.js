import { BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry, Quaternion, SphereGeometry, Vector3 } from 'three';
import { APPROACHES, CROSSWALKS, LEVEL, SIGNAL_POLES, STREET, mastHead } from '../config.js';
import { ATLAS, BLADES, drawBladeAtlas, drawSignalAtlas } from './signalsAtlas.js';

const Y0 = LEVEL.street;
const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const BALL = new SphereGeometry(1, 14, 10);
const ONE = [1, 1, 1];

const TINT = {
  pole: 0x3b4144,
  sleeve: 0x2e3336,
  housing: 0x15191b,
  plate: 0x0d0f10,
  border: 0xa88a2a,
  visor: 0x121516,
  cabinet: 0x596064,
  cabinetDark: 0x2a2e31,
  button: 0x8a6a1c,
  lamp: 0x2a2e31,
};

const MAST = { top: 9.04, r0: 0.125, r1: 0.085, armY: 6.2, armTip: 1.0, poleHeadY: 4.45 };
const POST = { top: 3.75, r: 0.07 };
const HEAD = { cell: 0.4, width: 0.38, depth: 0.24, lens: 0.155, bulge: 0.05, plateW: 0.66, plateH: 1.46 };
const VISOR = [[-75, 0.1], [-45, 0.17], [-15, 0.2], [15, 0.2], [45, 0.17], [75, 0.1]];
const PED = { y: 3.14, cell: 0.36, width: 0.38, height: 1.1, depth: 0.18 };
const BLADE = { h: 0.34, drop: 0.3 };
const LAMP_ORDER = ['R', 'Y', 'G'];

function frameAt(x, y, z, dir) {
  const yaw = Math.atan2(dir[0], dir[1]);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { yaw, at: (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c] };
}

function tube(b, p0, p1, r0, r1, color, seg = 10) {
  const d = new Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  const len = d.length();
  const mid = new Vector3(p0[0], p0[1], p0[2]).addScaledVector(d, 0.5);
  const q = new Quaternion().setFromUnitVectors(UP, d.normalize());
  b.add(new CylinderGeometry(r1, r0, len, seg, 1, false), new Matrix4().compose(mid, q, new Vector3(1, 1, 1)), color);
}

function ellipsoid(b, p, yaw, sx, sy, sz, color) {
  const q = new Quaternion().setFromAxisAngle(UP, yaw);
  b.add(BALL, new Matrix4().compose(new Vector3(p[0], p[1], p[2]), q, new Vector3(sx, sy, sz)), color);
}

function lensGeometry(radius, bulge) {
  const rs = (radius * radius + bulge * bulge) / (2 * bulge);
  const a = Math.asin(radius / rs);
  const g = new SphereGeometry(rs, 18, 4, 0, TAU, 0, a);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -rs * Math.cos(a));
  return g;
}

function signGeometry(signs) {
  const corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  const pos = [];
  const uv = [];
  for (const q of signs) {
    for (const side of [1, -1]) {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const c = corners[i];
        pos.push(...q.f.at(c[0] * q.w * side, c[1] * q.h, q.z * side));
        uv.push(c[2], q.v0 + (q.v1 - q.v0) * c[3]);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

export default async function signals(ctx) {
  const { mat, lights, palette, geo, timetable } = ctx;
  const TONE = palette.TONE;
  const hdr = (c, k) => c.clone().multiplyScalar(k);
  const ON = { R: hdr(TONE.signalRed, 4.4), Y: hdr(TONE.signalAmber, 3.6), G: hdr(TONE.signalGreen, 2.6) };
  const OFF = { R: hdr(TONE.signalRed, 0.042), Y: hdr(TONE.signalAmber, 0.036), G: hdr(TONE.signalGreen, 0.026) };
  const HALO = { R: hdr(TONE.signalRed, 1.5), Y: hdr(TONE.signalAmber, 1.25), G: hdr(TONE.signalGreen, 1.05) };
  const WALK_ON = hdr(TONE.walkWhite, 4.5);
  const WALK_OFF = hdr(TONE.walkWhite, 0.02);
  const DONT_ON = hdr(TONE.dontRed, 6);
  const DONT_OFF = hdr(TONE.dontRed, 0.03);
  const COUNT_FLASH = hdr(TONE.signalAmber, 5);
  const DOT = hdr(TONE.dontRed, 3);
  const BLACK = new Color(0, 0, 0);

  const group = new Group();
  group.name = 'signals';
  const body = new geo.Builder();
  const glass = new geo.Builder();
  const lensSlots = [];
  const haloSlots = [];
  const dotSlots = [];
  const pedSlots = [];
  const faceSlots = [];
  const signs = [];

  function vehicleHead(x, y, z, face, off, road) {
    const f = frameAt(x, y, z, face);
    const ry = f.yaw;
    const zPlate = off + 0.01;
    const zBody = off + 0.02 + HEAD.depth / 2;
    const zFront = off + 0.02 + HEAD.depth;
    body.box(...f.at(0, 0, off / 2), 0.09, 0.42, off, { ry, color: TINT.sleeve });
    body.box(...f.at(0, 0, zPlate), HEAD.plateW, HEAD.plateH, 0.02, { ry, color: TINT.plate });
    const bw = 0.035;
    const zb = zPlate + 0.012;
    body.box(...f.at(0, HEAD.plateH / 2 - bw / 2, zb), HEAD.plateW, bw, 0.006, { ry, color: TINT.border });
    body.box(...f.at(0, -HEAD.plateH / 2 + bw / 2, zb), HEAD.plateW, bw, 0.006, { ry, color: TINT.border });
    body.box(...f.at(HEAD.plateW / 2 - bw / 2, 0, zb), bw, HEAD.plateH - bw * 2, 0.006, { ry, color: TINT.border });
    body.box(...f.at(-HEAD.plateW / 2 + bw / 2, 0, zb), bw, HEAD.plateH - bw * 2, 0.006, { ry, color: TINT.border });
    LAMP_ORDER.forEach((lamp, i) => {
      const cy = (1 - i) * HEAD.cell;
      body.box(...f.at(0, cy, zBody), HEAD.width, HEAD.cell - 0.012, HEAD.depth, { ry, color: TINT.housing });
      const rv = HEAD.lens + 0.02;
      const w = 2 * rv * Math.tan(Math.PI / 12) + 0.01;
      for (const [deg, len] of VISOR) {
        const phi = (deg * Math.PI) / 180;
        body.box(...f.at(-Math.sin(phi) * rv, cy + Math.cos(phi) * rv, zFront + len / 2 - 0.01), w, 0.012, len, { ry, rz: phi, color: TINT.visor });
      }
      lensSlots.push({ pos: f.at(0, cy, zFront + 0.002), yaw: ry, road, lamp, color: OFF[lamp] });
      haloSlots.push({ pos: f.at(0, cy, zPlate + 0.02), yaw: ry, scale: [HEAD.plateW, HEAD.plateW, 1] });
    });
  }

  function pedHead(p, r) {
    const cw = CROSSWALKS.find((c) => c.id === p.ped.crosswalk);
    const f = frameAt(p.x, PED.y, p.z, p.ped.face);
    const ry = f.yaw;
    const z0 = r + 0.03;
    const zf = z0 + PED.depth;
    body.box(...f.at(0, 0, z0 + PED.depth / 2), PED.width, PED.height, PED.depth, { ry, color: TINT.housing });
    for (const by of [-0.34, 0.34]) body.box(...f.at(0, by, z0 / 2), 0.08, 0.06, z0 + 0.02, { ry, color: TINT.sleeve });
    for (const cy of [PED.cell, 0, -PED.cell]) {
      body.box(...f.at(0, cy + PED.cell / 2 - 0.006, zf + 0.055), PED.width + 0.02, 0.014, 0.13, { ry, color: TINT.visor });
      for (const sx of [-1, 1]) body.box(...f.at(sx * (PED.width / 2 + 0.003), cy, zf + 0.03), 0.012, PED.cell - 0.03, 0.08, { ry, color: TINT.visor });
    }
    const index = faceSlots.length;
    const zq = zf + 0.004;
    faceSlots.push({ pos: f.at(-0.082, PED.cell, zq), yaw: ry, scale: [0.15, 0.28, 1] });
    faceSlots.push({ pos: f.at(0.082, PED.cell, zq), yaw: ry, scale: [0.15, 0.28, 1] });
    faceSlots.push({ pos: f.at(0, 0, zq), yaw: ry, scale: [0.33, 0.33, 1] });
    faceSlots.push({ pos: f.at(0, -PED.cell, zq), yaw: ry, scale: [0.33, 0.33, 1] });
    pedSlots.push({ index, walk: cw.walk, road: cw.road });
    const fb = frameAt(p.x, Y0 + 1.05, p.z, [-p.ped.face[0], -p.ped.face[1]]);
    body.box(...fb.at(0, 0, r + 0.03), 0.11, 0.2, 0.07, { ry: fb.yaw, color: TINT.button });
    tube(body, fb.at(0, -0.04, r + 0.06), fb.at(0, -0.04, r + 0.078), 0.028, 0.028, TINT.sleeve, 8);
    dotSlots.push({ pos: fb.at(0, 0.05, r + 0.066), yaw: fb.yaw, scale: [0.13, 0.13, 0.13], color: DOT });
  }

  function mastPole(p) {
    const { x, z } = p;
    const approach = APPROACHES.find((a) => a.id === p.approach);
    const road = approach.road;
    const top = Y0 + MAST.top;
    const radiusAt = (h) => MAST.r0 + ((MAST.r1 - MAST.r0) * h) / MAST.top;
    body.cyl(x, Y0 + 0.025, z, 0.15, 0.05, { color: TINT.sleeve, seg: 14 });
    body.cyl(x, Y0 + 0.45, z, 0.148, 0.8, { r2: 0.135, color: TINT.sleeve, seg: 14 });
    body.cyl(x, Y0 + MAST.top / 2, z, MAST.r0, MAST.top, { r2: MAST.r1, color: TINT.pole, seg: 14 });
    body.sphere(x, top, z, MAST.r1, { sy: 0.05, color: TINT.pole, seg: 10 });

    const ax = p.arm[0];
    const az = p.arm[1];
    const armY = Y0 + MAST.armY;
    const lateral = ax !== 0 ? Math.abs(x) : Math.abs(z);
    const len = lateral - MAST.armTip;
    const along = (d, y) => [x + ax * d, y, z + az * d];
    body.cyl(x, armY, z, 0.15, 0.4, { color: TINT.sleeve, seg: 14 });
    tube(body, along(0.05, armY), along(len, armY), 0.085, 0.052, TINT.pole, 12);
    body.sphere(...along(len, armY), 0.052, { color: TINT.pole, seg: 8 });
    tube(body, along(0.08, armY - 0.75), along(1.0, armY - 0.04), 0.032, 0.028, TINT.pole, 8);
    tube(body, along(0.06, armY + 1.35), along(len * 0.66, armY + 0.05), 0.017, 0.017, TINT.pole, 6);

    for (const lane of approach.lanes) vehicleHead(ax !== 0 ? lane : x, armY, ax !== 0 ? z : lane, p.face, 0.1, road);
    vehicleHead(x, Y0 + MAST.poleHeadY, z, p.face, radiusAt(MAST.poleHeadY) + 0.04, road);
    pedHead(p, radiusAt(PED.y - Y0));

    const mid = (approach.lanes[0] + approach.lanes[1]) / 2;
    const row = BLADES.rows[road === 'ew' ? 'ns' : 'ew'];
    const bw = BLADE.h * BLADES.aspect;
    const bf = frameAt(...along(lateral - Math.abs(mid), armY - BLADE.drop), p.face);
    body.box(...bf.at(0, 0, 0), bw + 0.06, BLADE.h + 0.06, 0.03, { ry: bf.yaw, color: TINT.plate });
    for (const sx of [-0.45, 0.45]) body.box(...bf.at(sx, BLADE.h / 2 + 0.08, 0), 0.035, 0.14, 0.02, { ry: bf.yaw, color: TINT.sleeve });
    signs.push({ f: bf, w: bw, h: BLADE.h, z: 0.017, v0: row[0], v1: row[1] });

    const head = mastHead(p);
    const cx = head[0] - x;
    const cz = head[2] - z;
    const reach = Math.hypot(cx, cz);
    const dir = [cx / reach, cz / reach];
    const toward = (d, y) => [x + dir[0] * d, y, z + dir[1] * d];
    body.cyl(x, top - 0.3, z, 0.12, 0.3, { color: TINT.sleeve, seg: 12 });
    tube(body, toward(0.05, top - 0.3), toward(reach - 0.32, head[1] + 0.09), 0.055, 0.04, TINT.lamp, 10);
    tube(body, toward(0.08, top - 1.1), toward(1.15, top - 0.2), 0.02, 0.02, TINT.lamp, 6);
    const lf = frameAt(head[0], head[1], head[2], dir);
    body.box(...lf.at(0, 0.06, -0.05), 0.2, 0.07, 0.68, { ry: lf.yaw, color: TINT.lamp });
    ellipsoid(body, lf.at(0, 0.095, -0.05), lf.yaw, 0.1, 0.05, 0.35, TINT.lamp);
    ellipsoid(glass, lf.at(0, 0.0, 0.05), lf.yaw, 0.16, 0.095, 0.24, 0xffffff);
    lights.add({
      zone: 'street',
      position: head,
      color: TONE.sodium,
      intensity: STREET.mastLight.intensity,
      cutoff: STREET.mastLight.cutoff,
      direction: [0, -1, 0],
      angle: STREET.mastLight.angle,
      penumbra: STREET.mastLight.penumbra,
      name: `signals-${p.id}`,
    });
  }

  function postPole(p) {
    const top = Y0 + POST.top;
    body.cyl(p.x, Y0 + 0.02, p.z, 0.12, 0.04, { color: TINT.sleeve, seg: 12 });
    body.cyl(p.x, Y0 + 0.3, p.z, 0.1, 0.56, { r2: 0.085, color: TINT.sleeve, seg: 12 });
    body.cyl(p.x, Y0 + POST.top / 2, p.z, POST.r, POST.top, { color: TINT.pole, seg: 12 });
    body.sphere(p.x, top, p.z, POST.r + 0.012, { sy: 0.05, color: TINT.sleeve, seg: 10 });
    pedHead(p, POST.r);
  }

  function cabinet(p) {
    const f = frameAt(p.x + p.face[0] * 1.55, Y0, p.z + p.face[1] * 1.55, [-p.arm[0], -p.arm[1]]);
    const ry = f.yaw;
    body.box(...f.at(0, 0.04, 0), 0.8, 0.08, 0.5, { ry, color: TINT.cabinetDark });
    body.box(...f.at(0, 0.08 + 0.62, 0), 0.72, 1.24, 0.42, { ry, color: TINT.cabinet });
    body.box(...f.at(0, 1.34, 0), 0.78, 0.04, 0.48, { ry, color: TINT.cabinetDark });
    body.box(...f.at(0, 0.72, 0.211), 0.012, 1.1, 0.008, { ry, color: TINT.cabinetDark });
    for (let i = 0; i < 4; i++) body.box(...f.at(-0.18, 1.12 - i * 0.045, 0.212), 0.2, 0.014, 0.008, { ry, color: TINT.cabinetDark });
    body.box(...f.at(0.07, 0.74, 0.215), 0.025, 0.12, 0.014, { ry, color: TINT.cabinetDark });
    dotSlots.push({ pos: f.at(0.24, 1.18, 0.211), yaw: ry, scale: [0.1, 0.1, 0.1], color: hdr(TONE.signalGreen, 2.5) });
  }

  for (const p of SIGNAL_POLES) {
    if (p.kind === 'mast') mastPole(p);
    else postPole(p);
  }
  cabinet(SIGNAL_POLES.find((p) => p.id === 'mN'));

  const bodyMesh = new Mesh(body.build(), mat.std('street', { vertexColors: true, roughness: 0.55, metalness: 0.1 }));
  bodyMesh.name = 'signals-body';
  group.add(bodyMesh);

  const glassMesh = new Mesh(glass.build(), mat.glow({ color: TONE.sodium, intensity: 4.5 }));
  glassMesh.name = 'signals-luminaires';
  group.add(glassMesh);

  const bladeTex = ctx.text.canvasTexture(BLADES.width, BLADES.height, drawBladeAtlas);
  const bladeMesh = new Mesh(signGeometry(signs), mat.glow({ map: bladeTex, color: TONE.tungsten, intensity: 1.1 }));
  bladeMesh.name = 'signals-blades';
  group.add(bladeMesh);

  const dummy = new Object3D();

  function instanced(name, geometry, material, slots) {
    const mesh = new InstancedMesh(geometry, material, slots.length);
    mesh.name = name;
    slots.forEach((s, i) => {
      const k = s.scale || ONE;
      dummy.position.set(s.pos[0], s.pos[1], s.pos[2]);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(k[0], k[1], k[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, s.color || BLACK);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    return mesh;
  }

  const lensMat = mat.glow({
    color: 0xffffff,
    shader: {
      vertexPars: 'varying vec2 vLensUv;',
      vertex: 'vLensUv = uv;',
      fragmentPars: 'varying vec2 vLensUv;',
      surface: 'diffuseColor.rgb *= mix( 1.0, 0.36, smoothstep( 0.12, 0.8, 1.0 - vLensUv.y ) );',
    },
  });
  const lens = instanced('signals-lenses', lensGeometry(HEAD.lens, HEAD.bulge), lensMat, [...lensSlots, ...dotSlots]);

  const softDisc = {
    vertexPars: 'varying vec2 vHaloUv;',
    vertex: 'vHaloUv = uv;',
    fragmentPars: 'varying vec2 vHaloUv;',
    surface: 'float haloF = 1.0 - smoothstep( 0.35, 1.0, length( vHaloUv * 2.0 - 1.0 ) );\ndiffuseColor.rgb *= haloF;',
  };
  const halo = instanced('signals-halos', new PlaneGeometry(1, 1), mat.additive({ color: 0xffffff, shader: softDisc }), haloSlots);

  const atlas = ctx.text.canvasTexture(ATLAS.grid * ATLAS.cell, ATLAS.grid * ATLAS.cell, drawSignalAtlas);
  const cells = new Float32Array(faceSlots.length).fill(ATLAS.blank);
  const faceGeo = new PlaneGeometry(1, 1);
  const cellAttr = new InstancedBufferAttribute(cells, 1);
  cellAttr.setUsage(DynamicDrawUsage);
  faceGeo.setAttribute('aCell', cellAttr);
  const faceMat = mat.glow({
    color: 0xffffff,
    shader: {
      uniforms: { uSignalAtlas: { value: atlas } },
      vertexPars: 'attribute float aCell;\nvarying vec2 vFaceUv;',
      vertex: 'vFaceUv = ( vec2( mod( aCell, 4.0 ), floor( aCell * 0.25 ) ) + uv ) * 0.25;',
      fragmentPars: 'uniform sampler2D uSignalAtlas;\nvarying vec2 vFaceUv;',
      surface: 'diffuseColor.rgb *= texture2D( uSignalAtlas, vFaceUv ).r;',
    },
  });
  const faces = instanced('signals-ped-faces', faceGeo, faceMat, faceSlots);

  ctx.add(group, { freeze: true });

  const LAMP_CODE = { G: 0, Y: 1, R: 2 };
  const PED_CODE = { walk: 0, flash: 1, dont: 2 };
  let lastKey = -1;
  let shown = null;

  function apply(t) {
    const s = timetable.signalAt(t);
    const blink = timetable.mod(t, 1) < 0.5;
    const leftEW = Math.ceil(timetable.crossingLeft('ew', t));
    const leftNS = Math.ceil(timetable.crossingLeft('ns', t));
    const key = LAMP_CODE[s.ew] + 3 * LAMP_CODE[s.ns] + 9 * PED_CODE[s.walkEW] + 27 * PED_CODE[s.walkNS] + (blink ? 81 : 0) + 162 * (leftEW + 32 * leftNS);
    if (key === lastKey) return;
    lastKey = key;
    shown = s;
    for (let i = 0; i < lensSlots.length; i++) {
      const l = lensSlots[i];
      const lit = s[l.road] === l.lamp;
      lens.setColorAt(i, lit ? ON[l.lamp] : OFF[l.lamp]);
      halo.setColorAt(i, lit ? HALO[l.lamp] : BLACK);
    }
    for (const h of pedSlots) {
      const state = s[h.walk];
      const left = h.road === 'ew' ? leftEW : leftNS;
      const counting = state !== 'dont' && left > 0;
      const ink = !counting ? BLACK : state === 'walk' ? WALK_ON : COUNT_FLASH;
      cells[h.index] = counting && left >= 10 ? Math.floor(left / 10) : ATLAS.blank;
      cells[h.index + 1] = counting ? left % 10 : ATLAS.blank;
      cells[h.index + 2] = ATLAS.stand;
      cells[h.index + 3] = ATLAS.walk;
      faces.setColorAt(h.index, ink);
      faces.setColorAt(h.index + 1, ink);
      faces.setColorAt(h.index + 2, state === 'dont' || (state === 'flash' && blink) ? DONT_ON : DONT_OFF);
      faces.setColorAt(h.index + 3, state === 'walk' ? WALK_ON : WALK_OFF);
    }
    lens.instanceColor.needsUpdate = true;
    halo.instanceColor.needsUpdate = true;
    faces.instanceColor.needsUpdate = true;
    cellAttr.needsUpdate = true;
  }

  apply(0);

  return {
    frame(t) {
      apply(t);
    },
    stats() {
      return {
        poles: SIGNAL_POLES.length,
        vehicleLenses: lensSlots.length,
        pedHeads: pedSlots.length,
        ew: shown ? shown.ew : '',
        ns: shown ? shown.ns : '',
        walkEW: shown ? shown.walkEW : '',
        walkNS: shown ? shown.walkNS : '',
      };
    },
  };
}
