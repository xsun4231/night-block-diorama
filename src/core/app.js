import * as THREE from 'three';
import * as config from '../config.js';
import * as voids from './voids.js';
import * as clip from './clip.js';
import * as timetable from '../sim/timetable.js';
import * as earth from '../world/earth.js';
import { ESCALATOR_PATHS } from '../sim/escalatorPath.js';
import { hash2, hashString, makeRng } from './rng.js';
import { kelvin, lin, TONE } from './palette.js';
import { createLightRegistry } from './lights.js';
import { createMaterials } from './materials.js';
import { Builder, merge, rectXZ } from './geo.js';
import { canvasTexture, textTexture } from './text.js';
import { createEnvironment } from '../render/environment.js';
import { createPipeline } from '../render/pipeline.js';
import { createSection } from './section.js';

const loaders = import.meta.glob([
  '../camera/rig.js',
  '../world/blockout.js',
  '../world/street.js',
  '../world/buildings.js',
  '../world/park.js',
  '../world/station.js',
  '../world/fitout.js',
  '../sim/signals.js',
  '../sim/escalators.js',
  '../sim/trains.js',
  '../sim/traffic.js',
  '../sim/people.js',
  '../sim/nav.js',
  '../sim/crowd.js',
  '../ui/hud.js',
]);

export const FIXED = 1 / 60;

const ORDER = [
  'camera/rig',
  'world/blockout',
  'world/street',
  'world/buildings',
  'world/park',
  'world/station',
  'world/fitout',
  'sim/signals',
  'sim/escalators',
  'sim/trains',
  'sim/traffic',
  'sim/people',
  'sim/nav',
  'sim/crowd',
  'ui/hud',
];

const MAX_PIXELS = 4.2e6;
const REFRESH = 1000 / 60;

export async function createApp(canvas, hooks = {}) {
  const progress = hooks.progress || (() => {});
  const query = new URLSearchParams(window.location.search);
  const num = (key, fallback) => {
    const v = parseFloat(query.get(key));
    return Number.isFinite(v) ? v : fallback;
  };
  const list = (key) => (query.get(key) || '').split(',').map((s) => s.trim()).filter(Boolean);

  const errors = [];
  const record = (source, err) => {
    const message = err && err.stack ? `${err.message}\n${err.stack}` : String(err);
    if (errors.length < 60) errors.push({ source, message: message.slice(0, 4000) });
  };
  const nativeError = console.error.bind(console);
  console.error = (...args) => {
    record('console', args.map((a) => (a && a.stack ? a.stack : String(a))).join(' '));
    nativeError(...args);
  };
  window.addEventListener('error', (e) => record('window', e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => record('promise', e.reason));

  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const quality = { ...config.QUALITY };
  if (coarse) {
    quality.maxPixelRatio = 1.5;
    quality.dofTaps = 18;
  }
  quality.msaa = Math.max(0, Math.round(num('msaa', quality.msaa)));

  const unsupported = (message) => Object.assign(new Error(message), { unsupported: true });
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch (err) {
    throw unsupported(String(err && err.message ? err.message : err));
  }
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) {
    throw unsupported('This GPU cannot render to floating point targets.');
  }
  renderer.autoClear = false;
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.info.autoReset = false;
  renderer.setPixelRatio(1);
  quality.msaa = Math.min(quality.msaa, renderer.capabilities.maxSamples);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.CAMERA.fov, 1, config.CAMERA.near, config.CAMERA.far);
  const lights = createLightRegistry();
  const env = createEnvironment(renderer);
  const mat = createMaterials({ lights, env, quality });
  const pipeline = createPipeline(renderer, quality);
  const section = createSection({ renderer, quality, art: earth, record });
  scene.add(section.group);
  canvas.addEventListener('webglcontextrestored', () => {
    if (env.refresh) env.refresh();
  });

  let starting = null;
  scene.addEventListener('childadded', (e) => {
    if (starting) starting.objects.push(e.child);
  });

  for (const key of list('fx')) {
    if (key === 'nobloom') pipeline.fx.bloom = false;
    if (key === 'nodof') pipeline.fx.dof = false;
    if (key === 'nosection') section.group.visible = false;
  }
  pipeline.fx.view = Math.round(num('view', 0));
  pipeline.params.exposure = num('exposure', pipeline.params.exposure);

  const services = {};
  const listeners = {};
  const available = Object.keys(loaders).map((p) => p.replace(/^\.\.\//, '').replace(/\.js$/, ''));
  const only = list('only');
  const skip = list('skip');
  const chosen = ORDER.filter((name) => available.includes(name) && !skip.includes(name) && (only.length === 0 || only.includes(name) || name === 'camera/rig'));
  const modules = [];

  const state = {
    k: 0,
    acc: 0,
    paused: query.get('pause') === '1',
    speed: Math.max(0, num('speed', 1)),
    scale: 1,
    scaleLocked: query.has('dpr'),
    frames: 0,
    fps: 60,
    ms: 16.7,
    interval: REFRESH,
    ready: false,
    width: 0,
    height: 0,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 0,
  };

  const ctx = {
    THREE,
    scene,
    camera,
    renderer,
    canvas,
    config,
    T: config.T,
    FIXED,
    query,
    quality,
    mat,
    lights,
    env,
    pipeline,
    section,
    voids,
    clip,
    timetable,
    escalators: ESCALATOR_PATHS,
    palette: { kelvin, lin, TONE },
    geo: { Builder, merge, rectXZ },
    text: { textTexture, canvasTexture },
    hash: { hash2, hashString },
    debug: new Set(list('debug')),
    view: { focus: 180, target: new THREE.Vector3() },
    modules: {
      available,
      chosen,
      has: (name) => chosen.includes(name),
    },
    rng: (name) => makeRng(config.SEED, name),
    add(object, opts = {}) {
      if (opts.bloom) ctx.bloom(object);
      else if (opts.bloom !== false) ctx.autoBloom(object);
      if (opts.freeze) ctx.freeze(object);
      scene.add(object);
      return object;
    },
    autoBloom(object) {
      object.traverse((o) => {
        if (!o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        if (list.some((m) => m && m.userData && m.userData.glow)) o.layers.enable(1);
      });
      return object;
    },
    bloom(object) {
      object.traverse((o) => o.layers.enable(1));
      return object;
    },
    freeze(object) {
      object.traverse((o) => {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      });
      object.updateMatrixWorld(true);
      return object;
    },
    provide(name, api) {
      services[name] = api;
      return api;
    },
    service(name) {
      return services[name];
    },
    on(event, fn) {
      (listeners[event] || (listeners[event] = [])).push({ fn, owner: starting ? starting.name : 'runtime', dead: false });
    },
    emit(event, payload) {
      for (const l of listeners[event] || []) {
        if (l.dead) continue;
        try {
          l.fn(payload);
        } catch (err) {
          l.dead = true;
          listeners[event] = listeners[event].filter((x) => !x.dead);
          record(l.owner, err);
          nativeError(`listener of ${l.owner} for ${event} removed`, err);
        }
      }
    },
    time: {
      get t() {
        return state.k * FIXED;
      },
      get step() {
        return state.k;
      },
      get loop() {
        return timetable.mod(state.k * FIXED, config.T);
      },
    },
  };

  function resize() {
    const cssWidth = canvas.clientWidth || window.innerWidth;
    const cssHeight = canvas.clientHeight || window.innerHeight;
    const dpr = query.has('dpr') ? num('dpr', 1) : Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
    let ratio = dpr * state.scale;
    const pixels = cssWidth * cssHeight * ratio * ratio;
    if (pixels > MAX_PIXELS) ratio *= Math.sqrt(MAX_PIXELS / pixels);
    const width = Math.max(2, Math.round(cssWidth * ratio));
    const height = Math.max(2, Math.round(cssHeight * ratio));
    if (width === state.width && height === state.height && cssWidth === state.cssWidth && cssHeight === state.cssHeight) return;
    if (state.cssWidth && (cssWidth !== state.cssWidth || cssHeight !== state.cssHeight)) stale = wall;
    state.width = width;
    state.height = height;
    state.cssWidth = cssWidth;
    state.cssHeight = cssHeight;
    state.dpr = ratio;
    renderer.setSize(width, height, false);
    pipeline.setSize(width, height);
    camera.aspect = cssWidth / cssHeight;
    camera.updateProjectionMatrix();
    ctx.emit('resize', { width, height, cssWidth, cssHeight, ratio });
  }

  function hide(m) {
    for (const o of m.objects) o.visible = false;
    if (lights.mute) lights.mute(m.name);
  }

  function guard(m, fn) {
    if (m.failed) return;
    try {
      fn();
    } catch (err) {
      m.failed = true;
      m.error = String(err && err.message ? err.message : err);
      record(m.name, err);
      nativeError(`module ${m.name} stopped`, err);
      if (m.name.startsWith('sim/')) hide(m);
    }
  }

  function stepOnce() {
    state.k++;
    const t = state.k * FIXED;
    for (let i = 0; i < modules.length; i++) {
      const m = modules[i];
      if (m.api.step) guard(m, () => m.api.step(t, FIXED));
    }
  }

  function renderFrame(alpha, real, simDt) {
    resize();
    const t = (state.k - 1 + alpha) * FIXED;
    for (let i = 0; i < modules.length; i++) {
      const m = modules[i];
      if (m.api.frame) guard(m, () => m.api.frame(t, simDt, alpha, real));
    }
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    lights.update(camera);
    const loop = timetable.mod(t, config.T);
    section.update(camera, loop);
    pipeline.render(scene, camera, { focus: ctx.view.focus, time: loop });
    state.frames++;
  }

  let slow = 0;
  let fast = 0;
  let quick = 0;
  let lastDrop = -1e9;
  let wall = 0;
  let stale = -1;
  let trial = null;
  let barred = 0;
  let probe = [];
  let armed = false;

  function measure() {
    probe = [];
    armed = false;
  }

  function adapt(real) {
    wall += real;
    if (state.scaleLocked || state.paused) return;
    if (stale >= 0) {
      if (wall - stale < 1) return;
      stale = -1;
      slow = 0;
      fast = 0;
      quick = 0;
      trial = null;
      barred = 0;
      if (state.ms >= 1.05 * REFRESH) {
        measure();
        return;
      }
    }
    quick = state.ms < 0.93 * state.interval ? quick + real : 0;
    if (quick > 1) {
      state.interval = state.ms;
      quick = 0;
    }
    const ref = Math.max(state.interval, REFRESH);
    if (state.ms > 1.4 * ref) {
      slow += real;
      fast = 0;
    } else {
      slow = 0;
      fast = state.ms < 1.05 * ref ? fast + real : 0;
      if (fast > 2) barred = 0;
    }
    if (trial && wall - trial.at > 2) {
      if (state.ms <= trial.ms * 0.93) {
        trial = null;
      } else if (trial.tries === 2 || slow === 0 || state.scale <= 0.55) {
        state.scale = trial.scale;
        barred = state.ms;
        trial = null;
        slow = 0;
        measure();
      } else {
        state.scale = Math.max(0.55, state.scale * 0.85);
        trial.tries = 2;
        trial.at = wall;
        lastDrop = wall;
        slow = 0;
      }
    }
    if (slow > 2) {
      slow = 0;
      if (barred > 0 && state.ms > barred * 1.25) barred = 0;
      if (barred === 0 && !trial && state.scale > 0.55) {
        trial = { scale: state.scale, ms: state.ms, at: wall, tries: 1 };
        state.scale = Math.max(0.55, state.scale * 0.85);
        lastDrop = wall;
      }
    }
    if (fast > 6 && state.scale < 1 && wall - lastDrop > 20) {
      state.scale = Math.min(1, state.scale * 1.12);
      fast = 0;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !state.scaleLocked) measure();
  });

  let last = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    const elapsed = now - last;
    last = now;
    if (probe) {
      if (armed) probe.push(elapsed);
      armed = true;
      if (probe.length < 10) return;
      probe.sort((a, b) => a - b);
      state.interval = probe[4];
      if (!state.ready) state.ms = state.interval;
      probe = null;
      return;
    }
    const real = Math.min(0.1, Math.max(0, elapsed / 1000));
    let simDt = 0;
    if (!state.paused) {
      state.acc += real * state.speed;
      const limit = Math.max(8, Math.ceil(8 * state.speed));
      let n = 0;
      while (state.acc >= FIXED && n < limit) {
        stepOnce();
        state.acc -= FIXED;
        n++;
      }
      if (n === limit) state.acc = 0;
      simDt = real * state.speed;
    }
    renderFrame(state.paused ? 1 : state.acc / FIXED, real, simDt);
    if (elapsed > 0 && elapsed < 1000) {
      state.ms += (elapsed - state.ms) * 0.08;
      state.fps = 1000 / state.ms;
    }
    adapt(real);
    state.ready = true;
  }

  function stats() {
    const out = {
      time: Number((state.k * FIXED).toFixed(3)),
      loop: Number(timetable.mod(state.k * FIXED, config.T).toFixed(3)),
      step: state.k,
      frames: state.frames,
      fps: Number(state.fps.toFixed(1)),
      paused: state.paused,
      speed: state.speed,
      size: [state.width, state.height],
      ratio: Number(state.dpr.toFixed(3)),
      scale: Number(state.scale.toFixed(3)),
      interval: Number(state.interval.toFixed(2)),
      calls: pipeline.info.calls,
      triangles: pipeline.info.triangles,
      programs: renderer.info.programs ? renderer.info.programs.length : 0,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      lights: lights.stats(),
      modules: {},
    };
    for (const m of modules) {
      let s = null;
      if (m.api.stats && !m.failed) {
        try {
          s = m.api.stats();
        } catch (err) {
          s = { error: String(err) };
        }
      }
      out.modules[m.name] = m.failed ? { failed: m.error } : s || {};
    }
    return out;
  }

  const api = {
    ctx,
    errors,
    fx: pipeline.fx,
    params: pipeline.params,
    get ready() {
      return state.ready;
    },
    get time() {
      return state.k * FIXED;
    },
    get modules() {
      return modules.map((m) => ({ name: m.name, ok: !m.failed, error: m.error || null, ms: m.ms }));
    },
    pause(v = true) {
      state.paused = !!v;
      return state.paused;
    },
    speed(v) {
      if (v !== undefined) state.speed = Math.max(0, v);
      return state.speed;
    },
    advance(seconds = 0, draw = true) {
      const n = Math.max(0, Math.round(seconds / FIXED));
      for (let i = 0; i < n; i++) stepOnce();
      state.acc = 0;
      if (draw) renderFrame(1, 0, 0);
      return state.k * FIXED;
    },
    render() {
      renderFrame(1, 0, 0);
    },
    capture(type = 'image/jpeg', q = 0.9) {
      renderFrame(1, 0, 0);
      return canvas.toDataURL(type, q);
    },
    cam(pose, opts) {
      const cam = services.camera;
      if (!cam) return null;
      if (pose !== undefined) cam.set(pose, { auto: false, ...(opts || {}) });
      return cam.pose();
    },
    stats,
    service: (name) => services[name],
  };
  window.__city = api;

  async function compile() {
    const gl = renderer.getContext();
    let open = 0;
    for (const [layer, target] of [[0, pipeline.targets.rtScene], [1, pipeline.targets.rtGlow]]) {
      open++;
      camera.layers.set(layer);
      renderer.setRenderTarget(target);
      renderer.compileAsync(scene, camera).then(() => {
        open--;
      });
    }
    camera.layers.set(0);
    renderer.setRenderTarget(null);
    while (!gl.isContextLost() && (open > 0 || renderer.info.programs.some((p) => !p.isReady()))) {
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  resize();
  progress('building the block', 0.04);
  await new Promise((r) => setTimeout(r, 0));

  for (let i = 0; i < chosen.length; i++) {
    const name = chosen[i];
    const started = performance.now();
    const entry = { name, api: {}, failed: false, error: null, ms: 0, objects: [] };
    try {
      const mod = await loaders[`../${name}.js`]();
      if (typeof mod.default === 'function') {
        starting = entry;
        if (lights.setOwner) lights.setOwner(name);
        entry.api = (await mod.default(ctx)) || {};
      }
    } catch (err) {
      entry.failed = true;
      entry.error = String(err && err.message ? err.message : err);
      record(name, err);
      nativeError(`module ${name} failed to start`, err);
    }
    starting = null;
    if (lights.setOwner) lights.setOwner(null);
    if (entry.failed) hide(entry);
    entry.ms = Math.round(performance.now() - started);
    modules.push(entry);
    progress('building the block', 0.04 + (0.5 * (i + 1)) / chosen.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  const compiling = compile();
  const start = timetable.mod(num('t', 6), config.T);
  const warm = Math.max(0, num('warm', 300));
  const warmSteps = Math.round(warm / FIXED);
  state.k = Math.round(timetable.mod(start - warm, config.T) / FIXED);
  let done = 0;
  while (done < warmSteps) {
    const chunk = performance.now();
    while (done < warmSteps && performance.now() - chunk < 14) {
      stepOnce();
      done++;
    }
    progress('waking the city', 0.54 + (0.4 * done) / Math.max(1, warmSteps));
    await new Promise((r) => setTimeout(r, 0));
  }

  progress('first light', 0.96);
  await compiling;
  await compile();
  renderFrame(1, 0, 0);
  renderFrame(1, 0, 0);
  progress('', 1);
  last = performance.now();
  requestAnimationFrame(tick);
  return api;
}
