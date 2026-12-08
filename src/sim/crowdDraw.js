import { BoxGeometry, CapsuleGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, SphereGeometry } from 'three';

const ALBEDO = [0x8a8f98, 0x5b6c8c, 0x8c5b52, 0x6d7f62, 0xa39a84, 0x4d5560, 0x9a6f8a, 0xb0a070, 0x70929a, 0xc2c5c9];
const STATE_COLOR = [0x4dff7a, 0xffe04d, 0xff4d4d, 0xff9a3d, 0x4dd2ff, 0x4d7dff, 0xd24dff, 0xffffff, 0x9aa0a8];
const ENV = {
  street: [0.26, 0.1, 0.02],
  concourse: [0.39, 0.53, 0.67],
  line1: [0.35, 0.48, 0.6],
  line2: [0.35, 0.48, 0.6],
};

export function createDraw(ctx, max) {
  const service = ctx.service('people');
  const debug = ctx.debug.has('crowd');
  const m4 = new Matrix4();
  const col = new Color();
  const sa = { r: 0, g: 0, b: 0, dx: 0, dy: 1, dz: 0, f: 0 };
  const sb = { r: 0, g: 0, b: 0, dx: 0, dy: 1, dz: 0, f: 0 };
  let bodies = null;
  let marks = null;
  let n = 0;

  function instanced(geometry, material) {
    const mesh = new InstancedMesh(geometry, material, max);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    for (let i = 0; i < max; i++) mesh.setColorAt(i, col.setRGB(1, 1, 1));
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    return mesh;
  }

  if (!service) {
    const body = new CapsuleGeometry(0.2, 1.0, 4, 10);
    body.translate(0, 0.7, 0);
    const head = new SphereGeometry(0.15, 10, 8);
    head.translate(0, 1.55, 0);
    const nose = new BoxGeometry(0.1, 0.1, 0.16);
    nose.translate(0, 1.52, 0.16);
    const geometry = ctx.geo.merge([body, head, nose]) || body;
    bodies = instanced(geometry, ctx.mat.unlit({ color: 0xffffff, capped: true }));
    bodies.name = 'crowd-placeholders';
    ctx.add(bodies, { bloom: false });
  }
  if (debug) {
    marks = instanced(new BoxGeometry(0.16, 0.16, 0.16), ctx.mat.unlit({ color: 0xffffff }));
    marks.name = 'crowd-states';
    ctx.add(marks, { bloom: false });
  }

  const palette = ALBEDO.map((hex) => ctx.palette.lin(hex, 1));
  const states = STATE_COLOR.map((hex) => ctx.palette.lin(hex, 1));

  function begin() {
    n = 0;
    if (service) service.begin();
  }

  function put(x, y, z, heading, gait, pose, seed, zone, zoneB, mix, state) {
    if (service) service.put(x, y, z, heading, gait, pose, seed, zone, zoneB, mix);
    if (n >= max) return;
    if (bodies) {
      ctx.lights.sample(zone, x, y + 1, z, sa);
      let r = sa.r;
      let g = sa.g;
      let b = sa.b;
      let e = ENV[zone] || ENV.concourse;
      let er = e[0];
      let eg = e[1];
      let eb = e[2];
      if (zoneB && mix > 0) {
        ctx.lights.sample(zoneB, x, y + 1, z, sb);
        const k = 1 - mix;
        r = r * k + sb.r * mix;
        g = g * k + sb.g * mix;
        b = b * k + sb.b * mix;
        e = ENV[zoneB] || ENV.concourse;
        er = er * k + e[0] * mix;
        eg = eg * k + e[1] * mix;
        eb = eb * k + e[2] * mix;
      }
      const a = palette[seed % palette.length];
      const s = 0.318;
      m4.makeRotationY(heading);
      m4.setPosition(x, y, z);
      bodies.setMatrixAt(n, m4);
      bodies.setColorAt(n, col.setRGB(a.r * s * (r * 0.42 + er), a.g * s * (g * 0.42 + eg), a.b * s * (b * 0.42 + eb)));
    }
    if (marks) {
      m4.makeRotationY(0);
      m4.setPosition(x, y + 2.05, z);
      marks.setMatrixAt(n, m4);
      marks.setColorAt(n, states[state] || states[8]);
    }
    n++;
  }

  function end() {
    if (service) service.end();
    if (bodies) {
      bodies.count = n;
      bodies.instanceMatrix.needsUpdate = true;
      bodies.instanceColor.needsUpdate = true;
    }
    if (marks) {
      marks.count = n;
      marks.instanceMatrix.needsUpdate = true;
      marks.instanceColor.needsUpdate = true;
    }
  }

  return { begin, put, end, external: !!service };
}
