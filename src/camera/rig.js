import { MOUSE, Spherical, TOUCH, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BLOCK, CAMERA, DEG, T } from '../config.js';

const FIT = { top: 22, margin: 0.9 };
const ZOOM = { min: 0.16, max: 1.45, floor: 26 };
const KEEP = { side: BLOCK.half + 6, top: BLOCK.maxHeight + 7, bottom: BLOCK.bottom - 6 };
const PAN = { side: 29, top: 8, bottom: -23 };

export const PRESETS = {
  hero: { az: 45, el: 30, zoom: 1, target: CAMERA.target },
  back: { az: 225, el: 30, zoom: 1, target: CAMERA.target },
  left: { az: 315, el: 30, zoom: 1, target: CAMERA.target },
  far: { az: 135, el: 30, zoom: 1, target: CAMERA.target },
  top: { az: 0, el: 75.5, zoom: 0.8, target: [0, 0, 0] },
  topHero: { az: 45, el: 74, zoom: 1.12, target: [0, -2, 0] },
  low: { az: 45, el: 9, zoom: 0.95, target: [0, -9, 0] },
  front: { az: 0, el: 12, zoom: 0.8, target: [0, -9, 20] },
  right: { az: 90, el: 12, zoom: 0.8, target: [20, -9, 0] },
  street: { az: 45, el: 36, zoom: 0.52, target: [0, 1, 0] },
  cross: { az: 30, el: 28, dist: 62, target: [2, 0.5, 6] },
  shops: { az: 20, el: 16, dist: 66, target: [-20, 3, 22] },
  entA: { az: 12, el: 22, dist: 48, target: [-22, -2.5, 29] },
  entB: { az: 78, el: 22, dist: 48, target: [29, -2.5, -22] },
  conc: { az: 24, el: 15, dist: 58, target: [12, -4.2, 29] },
  concB: { az: 66, el: 15, dist: 58, target: [29, -4.2, 6] },
  gates: { az: 14, el: 18, dist: 40, target: [-8.5, -5, 29] },
  l1: { az: 6, el: 9, dist: 70, target: [4, -10.5, 29] },
  l1close: { az: 10, el: 12, dist: 40, target: [0, -11, 29] },
  l2: { az: 84, el: 9, dist: 74, target: [29, -15.5, 4] },
  l2close: { az: 80, el: 12, dist: 42, target: [29, -19, 2] },
  corner: { az: 45, el: 16, dist: 80, target: [26, -11, 26] },
  tunnel1: { az: 352, el: 10, dist: 44, target: [-24, -11.5, 28] },
  tunnel2: { az: 98, el: 10, dist: 44, target: [28, -19.5, -24] },
};

function fitDistance(aspect) {
  const tan = Math.tan((CAMERA.fov * DEG) / 2) * FIT.margin;
  const az = CAMERA.azimuth * DEG;
  const el = CAMERA.elevation * DEG;
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const right = [Math.cos(az), 0, -Math.sin(az)];
  const up = [dir[1] * right[2] - dir[2] * right[1], dir[2] * right[0] - dir[0] * right[2], dir[0] * right[1] - dir[1] * right[0]];
  const h = BLOCK.half;
  let fit = 0;
  for (const x of [-h, h]) {
    for (const y of [BLOCK.bottom, FIT.top]) {
      for (const z of [-h, h]) {
        const rx = x - CAMERA.target[0];
        const ry = y - CAMERA.target[1];
        const rz = z - CAMERA.target[2];
        const along = dir[0] * rx + dir[1] * ry + dir[2] * rz;
        const v = Math.abs(up[0] * rx + up[1] * ry + up[2] * rz) / tan;
        const w = Math.abs(right[0] * rx + right[1] * ry + right[2] * rz) / (tan * Math.max(0.2, aspect));
        fit = Math.max(fit, Math.max(v, w) + along);
      }
    }
  }
  return fit;
}

function smooth(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

export default async function rig(ctx) {
  const { camera, canvas } = ctx;
  const proxy = camera.clone();
  const controls = new OrbitControls(proxy, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = CAMERA.damping;
  controls.rotateSpeed = 0.62;
  controls.panSpeed = 0.9;
  controls.zoomSpeed = 1.15;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  controls.minPolarAngle = CAMERA.minPolar;
  controls.maxPolarAngle = CAMERA.maxPolar;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
  controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
  controls.cursorStyle = 'grab';
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0;

  const baseSpeed = 60 / (T / CAMERA.revolutionsPerLoop);
  const sph = new Spherical();
  const offset = new Vector3();
  const state = {
    auto: ctx.query.get('autorotate') !== '0',
    interacting: false,
    idle: CAMERA.idle,
    dist: 0,
    aspect: camera.aspect,
    fit: fitDistance(camera.aspect),
    tween: null,
    spin: 0,
  };

  function resolve(pose) {
    const p = typeof pose === 'string' ? PRESETS[pose] : pose;
    if (!p) throw new Error(`unknown camera preset ${pose}`);
    const polar = p.polar !== undefined ? p.polar : (90 - (p.el === undefined ? CAMERA.elevation : p.el)) * DEG;
    const dist = p.dist !== undefined ? p.dist : (p.zoom === undefined ? 1 : p.zoom) * state.fit;
    const target = p.target || CAMERA.target;
    return {
      az: (p.az === undefined ? CAMERA.azimuth : p.az) * DEG,
      polar: Math.max(0.02, Math.min(Math.PI - 0.02, polar)),
      dist,
      target: target.isVector3 ? target.clone() : new Vector3(target[0], target[1], target[2]),
    };
  }

  function current() {
    offset.copy(proxy.position).sub(controls.target);
    sph.setFromVector3(offset);
    return { az: sph.theta, polar: sph.phi, dist: sph.radius, target: controls.target.clone() };
  }

  function flush() {
    const damping = controls.enableDamping;
    const auto = controls.autoRotate;
    controls.enableDamping = false;
    controls.autoRotate = false;
    controls.update();
    controls.enableDamping = damping;
    controls.autoRotate = auto;
  }

  function apply(p) {
    sph.set(p.dist, p.polar, p.az);
    controls.target.copy(p.target);
    proxy.position.setFromSpherical(sph).add(p.target);
    proxy.lookAt(p.target);
  }

  function sync() {
    proxy.updateMatrixWorld();
    offset.copy(proxy.position).sub(controls.target);
    const goal = Math.max(1e-3, offset.length());
    if (!(state.dist > 0)) state.dist = goal;
    camera.position.copy(controls.target).addScaledVector(offset, state.dist / goal);
    camera.quaternion.copy(proxy.quaternion);
    camera.updateMatrixWorld();
    ctx.view.focus = state.dist;
    ctx.view.target.copy(controls.target);
  }

  function limits() {
    controls.maxDistance = state.fit * ZOOM.max;
    offset.copy(proxy.position).sub(controls.target);
    const len = offset.length() || 1;
    const dx = offset.x / len;
    const dy = offset.y / len;
    const dz = offset.z / len;
    const t = controls.target;
    let exit = Infinity;
    if (Math.abs(dx) > 1e-5) exit = Math.min(exit, ((dx > 0 ? KEEP.side : -KEEP.side) - t.x) / dx);
    if (Math.abs(dz) > 1e-5) exit = Math.min(exit, ((dz > 0 ? KEEP.side : -KEEP.side) - t.z) / dz);
    if (Math.abs(dy) > 1e-5) exit = Math.min(exit, ((dy > 0 ? KEEP.top : KEEP.bottom) - t.y) / dy);
    const base = Math.max(ZOOM.floor, state.fit * ZOOM.min);
    controls.minDistance = Math.min(controls.maxDistance, Math.max(base, Number.isFinite(exit) ? exit : base));
  }

  function clampTarget() {
    const t = controls.target;
    const cx = Math.max(-PAN.side, Math.min(PAN.side, t.x));
    const cy = Math.max(PAN.bottom, Math.min(PAN.top, t.y));
    const cz = Math.max(-PAN.side, Math.min(PAN.side, t.z));
    if (cx === t.x && cy === t.y && cz === t.z) return;
    proxy.position.x += cx - t.x;
    proxy.position.y += cy - t.y;
    proxy.position.z += cz - t.z;
    t.set(cx, cy, cz);
  }

  function set(pose, opts = {}) {
    state.tween = null;
    flush();
    apply(resolve(pose));
    clampTarget();
    limits();
    flush();
    limits();
    flush();
    if (opts.auto !== undefined) state.auto = !!opts.auto;
    state.idle = 0;
    state.dist = 0;
    sync();
    return current();
  }

  function flyTo(pose, seconds = 1.2) {
    const from = current();
    const to = resolve(pose);
    const turn = Math.PI * 2;
    to.az = from.az + ((((to.az - from.az) % turn) + turn + Math.PI) % turn) - Math.PI;
    flush();
    state.tween = { from, to, t: 0, d: Math.max(0.05, seconds) };
    state.idle = 0;
  }

  function onStart() {
    state.interacting = true;
    state.idle = 0;
  }

  function onEnd() {
    state.interacting = false;
    state.idle = 0;
  }

  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);

  const tap = { x: 0, y: 0, t: 0, lastX: 0, lastY: 0, last: -1e9 };

  function onDown(e) {
    if (state.tween) {
      state.tween = null;
      flush();
    }
    tap.x = e.clientX;
    tap.y = e.clientY;
    tap.t = performance.now();
  }

  function onUp(e) {
    const now = performance.now();
    if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8 || now - tap.t > 300) return;
    if (now - tap.last < 360 && Math.hypot(e.clientX - tap.lastX, e.clientY - tap.lastY) < 32) {
      tap.last = -1e9;
      flyTo('hero');
      return;
    }
    tap.last = now;
    tap.lastX = e.clientX;
    tap.lastY = e.clientY;
  }

  canvas.addEventListener('pointerdown', onDown, { capture: true });
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const first = ctx.query.get('cam');
  if (first && first.includes(',')) {
    const v = first.split(',').map(Number);
    set({ az: v[0], el: v[1], dist: v[2] || undefined, target: [v[3] || 0, v[4] === undefined ? CAMERA.target[1] : v[4], v[5] || 0] });
  } else {
    set(first && PRESETS[first] ? first : 'hero');
  }
  state.idle = CAMERA.idle;

  function frame(t, dt, alpha, real) {
    if (camera.aspect !== state.aspect) {
      const next = fitDistance(camera.aspect);
      const p = current();
      p.dist *= next / state.fit;
      state.dist *= next / state.fit;
      state.fit = next;
      state.aspect = camera.aspect;
      proxy.aspect = camera.aspect;
      proxy.updateProjectionMatrix();
      flush();
      apply(p);
      limits();
      flush();
    }
    if (state.tween) {
      const tw = state.tween;
      tw.t += real;
      const k = smooth(tw.t / tw.d);
      apply({
        az: tw.from.az + (tw.to.az - tw.from.az) * k,
        polar: tw.from.polar + (tw.to.polar - tw.from.polar) * k,
        dist: tw.from.dist * Math.pow(tw.to.dist / tw.from.dist, k),
        target: offset.copy(tw.from.target).lerp(tw.to.target, k).clone(),
      });
      state.idle = 0;
      if (tw.t >= tw.d) state.tween = null;
    }
    state.idle = state.interacting ? 0 : state.idle + real;
    state.spin = state.auto ? smooth((state.idle - CAMERA.idle) / CAMERA.easeIn) : 0;
    controls.autoRotateSpeed = baseSpeed * state.spin;
    controls.dampingFactor = 1 - Math.pow(1 - CAMERA.damping, Math.max(0.25, Math.min(4, real * 60)));
    limits();
    controls.update(real);
    clampTarget();
    offset.copy(proxy.position).sub(controls.target);
    const goal = offset.length();
    state.dist = state.dist > 0 ? state.dist + (goal - state.dist) * (1 - Math.exp(-real * 11)) : goal;
    sync();
  }

  const api = {
    controls,
    presets: PRESETS,
    set,
    flyTo,
    pose() {
      const p = current();
      return { az: p.az / DEG, el: 90 - p.polar / DEG, dist: p.dist, zoom: p.dist / state.fit, target: p.target.toArray() };
    },
    auto(v) {
      if (v !== undefined) state.auto = !!v;
      return state.auto;
    },
    get fit() {
      return state.fit;
    },
  };
  ctx.provide('camera', api);

  return {
    frame,
    stats() {
      return { spin: Number(state.spin.toFixed(3)), idle: Number(state.idle.toFixed(2)), dist: Number(state.dist.toFixed(1)), auto: state.auto };
    },
    dispose() {
      controls.dispose();
      canvas.removeEventListener('pointerdown', onDown, { capture: true });
      canvas.removeEventListener('pointerup', onUp);
    },
  };
}
