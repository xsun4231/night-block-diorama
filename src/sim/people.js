import { BufferAttribute, DynamicDrawUsage, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh, InterleavedBufferAttribute, Mesh, PlaneGeometry } from 'three';
import { PEOPLE, TAN_S } from '../config.js';
import { buildBody } from './peopleBody.js';
import { FIELD, LOOK_STRIDE, buildLooks, lookIndex } from './peopleLook.js';
import { peopleShader } from './peopleShader.js';
import { createDemo } from './peopleDemo.js';

const TAU = Math.PI * 2;
const STRIDE = 32;
const CUT = 32;
const ATTRIBUTES = ['iPos', 'iAnim', 'iLightE', 'iLightD', 'iLookA', 'iLookB', 'iLookC', 'iLookD'];

export default async function people(ctx) {
  const { mat, lights, env } = ctx;
  const looks = buildLooks(ctx.rng('people'));
  const demo = ctx.debug.has('people') ? createDemo(ctx, looks) : null;
  const max = PEOPLE.max;
  const cap = max + (demo ? demo.max : 0);

  const body = buildBody();
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(new BufferAttribute(body.index, 1));
  geometry.setAttribute('position', new BufferAttribute(body.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(body.normal, 3));
  geometry.setAttribute('aRig', new BufferAttribute(body.rig, 4));
  geometry.setAttribute('aShade', new BufferAttribute(body.shade, 1));
  const data = new Float32Array(cap * STRIDE);
  const buffer = new InstancedInterleavedBuffer(data, STRIDE, 1);
  buffer.setUsage(DynamicDrawUsage);
  ATTRIBUTES.forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const figures = new Mesh(geometry, mat.unlit({ capped: 0x26282c, shader: peopleShader }));
  figures.name = 'people-figures';
  figures.frustumCulled = false;

  const quad = new PlaneGeometry(1, 1);
  quad.rotateX(-Math.PI / 2);
  const blobs = new InstancedMesh(quad, mat.blob({ opacity: 0.72 }), cap);
  blobs.name = 'people-shadows';
  blobs.instanceMatrix.setUsage(DynamicDrawUsage);
  blobs.frustumCulled = false;
  blobs.count = 0;
  const shadow = blobs.instanceMatrix.array;

  const group = new Group();
  group.name = 'people';
  group.add(blobs, figures);
  ctx.add(group);

  const under = (zone) => [0, env.intensity(zone)];
  const envOf = { street: [env.intensity('street'), 0], concourse: under('concourse'), line1: under('line1'), line2: under('line2') };
  const sampleA = { r: 0, g: 0, b: 0, dx: 0, dy: 1, dz: 0, f: 0 };
  const sampleB = { r: 0, g: 0, b: 0, dx: 0, dy: 1, dz: 0, f: 0 };

  let count = 0;
  let shown = 0;
  let culled = 0;
  let served = false;
  let external = false;
  let own = false;
  let demoTime = 0;

  function put(x, y, z, heading, gait, pose, seed, zone, zoneB, mix) {
    if (count >= cap) return;
    const sh = Math.sin(heading);
    const ch = Math.cos(heading);
    const ax = x < 0 ? -x : x;
    const az = z < 0 ? -z : z;
    if (ax > 31.4 || az > 31.4) {
      const as = sh < 0 ? -sh : sh;
      const ac = ch < 0 ? -ch : ch;
      const reach = 0.17 + 0.3 * pose;
      if (ax - 0.3 * ac - reach * as > CUT || az - 0.3 * as - reach * ac > CUT) {
        culled++;
        return;
      }
    }
    lights.sample(zone, x, y + 1, z, sampleA);
    let er = sampleA.r;
    let eg = sampleA.g;
    let eb = sampleA.b;
    let f = sampleA.f;
    let dx = sampleA.dx * f;
    let dy = sampleA.dy * f;
    let dz = sampleA.dz * f;
    const ea = envOf[zone] || envOf.concourse;
    let ws = ea[0];
    let wu = ea[1];
    let onBank = 0;
    let slope = 0;
    if (zoneB !== undefined && zoneB !== null && mix > 0) {
      const m = mix < 1 ? mix : 1;
      const k = 1 - m;
      lights.sample(zoneB, x, y + 1, z, sampleB);
      const fb = sampleB.f * m;
      er = er * k + sampleB.r * m;
      eg = eg * k + sampleB.g * m;
      eb = eb * k + sampleB.b * m;
      dx = dx * k + sampleB.dx * fb;
      dy = dy * k + sampleB.dy * fb;
      dz = dz * k + sampleB.dz * fb;
      f = f * k + fb;
      const eu = envOf[zoneB] || envOf.concourse;
      let me = m;
      if (zone === 'street') me = 1 - k * k * k;
      else if (zoneB === 'street') me = m * m * m;
      ws = ws * (1 - me) + eu[0] * me;
      wu = wu * (1 - me) + eu[1] * me;
      if (m < 1) {
        onBank = 1;
        if (zoneB === 'line1') slope = TAN_S * sh;
        else if (zoneB === 'line2' || x > 0) slope = -TAN_S * ch;
        else slope = -TAN_S * sh;
      }
    }
    const o = count * STRIDE;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = heading;
    data[o + 4] = gait - TAU * Math.floor(gait / TAU);
    data[o + 5] = pose;
    data[o + 6] = ws;
    data[o + 7] = wu;
    data[o + 8] = er;
    data[o + 9] = eg;
    data[o + 10] = eb;
    data[o + 11] = f;
    data[o + 12] = dx;
    data[o + 13] = dy;
    data[o + 14] = dz;
    data[o + 15] = slope;
    const l = lookIndex(seed) * LOOK_STRIDE;
    for (let k = 0; k < LOOK_STRIDE; k++) data[o + 16 + k] = looks[l + k];
    const size = 0.66 * looks[l + FIELD.wide] * looks[l + FIELD.tall] * (1 - 0.3 * onBank);
    const long = size * (1 + 0.3 * pose);
    const b = count * 16;
    shadow[b] = ch * size;
    shadow[b + 1] = 0;
    shadow[b + 2] = -sh * size;
    shadow[b + 3] = 0;
    shadow[b + 4] = 0;
    shadow[b + 5] = 1;
    shadow[b + 6] = 0;
    shadow[b + 7] = 0;
    shadow[b + 8] = sh * long;
    shadow[b + 9] = 0;
    shadow[b + 10] = ch * long;
    shadow[b + 11] = 0;
    shadow[b + 12] = x;
    shadow[b + 13] = y + 0.015;
    shadow[b + 14] = z;
    shadow[b + 15] = 1;
    count++;
  }

  function begin() {
    if (!own) external = true;
    count = 0;
    culled = 0;
    if (demo) demo.run(demoTime, put);
  }

  function end() {
    geometry.instanceCount = count;
    blobs.count = count;
    if (count > 0) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, count * STRIDE);
      buffer.needsUpdate = true;
      blobs.instanceMatrix.clearUpdateRanges();
      blobs.instanceMatrix.addUpdateRange(0, count * 16);
      blobs.instanceMatrix.needsUpdate = true;
    }
    shown = count;
    served = true;
  }

  ctx.provide('people', {
    begin,
    put,
    end,
    max,
    get count() {
      return count;
    },
  });

  return {
    frame(t) {
      demoTime = t;
      if (external) {
        if (!served && shown > 0) {
          count = 0;
          end();
        }
        served = false;
        return;
      }
      if (demo) {
        own = true;
        begin();
        end();
        own = false;
      }
    },
    stats() {
      return { count: shown, max, culled, triangles: body.triangles, vertices: body.vertices, demo: !!demo };
    },
  };
}
