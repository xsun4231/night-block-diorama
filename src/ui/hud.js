const VIEWS = [
  { preset: 'hero', label: 'block' },
  { preset: 'street', label: 'street' },
  { preset: 'conc', label: 'hall' },
  { preset: 'l1', label: 'line 1' },
  { preset: 'l2', label: 'line 2' },
  { preset: 'top', label: 'plan' },
];

const SPEED = { min: 0.125, max: 8 };
const HINT = { first: 9, keys: 4.5 };
const FLY = 1.6;
const TAIL = 12;
const LAMP = { G: '#5ed3a6', Y: '#ffc05c', R: '#f2573b' };
const BAND = { G: 'rgba(94, 211, 166, .9)', Y: 'rgba(255, 192, 92, .98)', R: 'rgba(242, 87, 59, .36)' };
const GESTURES = {
  mouse: 'drag to orbit · scroll or pinch to zoom · right-drag to pan · double-click to reset',
  touch: 'drag to orbit · pinch to zoom · two fingers to pan · double-tap to reset',
};
const KEYS = 'space pause · 1–6 views · [ ] speed · r reset · h hide';
const FRACTIONS = { 0.5: '½', 0.25: '¼', 0.125: '⅛' };

const CSS = `
.nb-hud {
  --pad: 28px;
  --lab: 46px;
  --out: 44px;
  --rh: 11px;
  --ink: 224, 215, 200;
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  font: 500 10px/1.3 system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  letter-spacing: .16em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--ink), .82);
  text-shadow: 0 0 2px rgba(5, 7, 11, .9), 0 0 10px rgba(5, 7, 11, .85);
  -webkit-font-smoothing: antialiased;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  transition: opacity .45s ease;
}
.nb-hud.nb-off { opacity: 0; }
.nb-hud.nb-off .nb-btn { pointer-events: none; }
.nb-hud::before, .nb-hud::after {
  content: '';
  position: absolute;
  bottom: 0;
  z-index: -1;
  width: min(700px, 58%);
  height: 300px;
}
.nb-hud::before { left: 0; background: radial-gradient(farthest-side at 0 100%, rgba(5, 7, 11, .8), rgba(5, 7, 11, .64) 42%, rgba(5, 7, 11, .3) 72%, rgba(5, 7, 11, 0)); }
.nb-hud::after { right: 0; background: radial-gradient(farthest-side at 100% 100%, rgba(5, 7, 11, .8), rgba(5, 7, 11, .64) 42%, rgba(5, 7, 11, .3) 72%, rgba(5, 7, 11, 0)); }
.nb-btn { pointer-events: auto; cursor: pointer; touch-action: manipulation; }
.nb-cap, .nb-time { position: absolute; }
.nb-cap {
  left: calc(var(--pad) + env(safe-area-inset-left, 0px));
  bottom: calc(var(--pad) + env(safe-area-inset-bottom, 0px));
}
.nb-rule { display: block; width: 20px; height: 1px; margin: 0 0 11px 1px; background: rgba(var(--ink), .55); }
.nb-title { font-size: 13px; line-height: 1.2; font-weight: 600; letter-spacing: .4em; color: rgba(var(--ink), .96); }
.nb-sub, .nb-census { margin-top: 5px; font-size: 9px; letter-spacing: .22em; color: rgba(var(--ink), .6); }
.nb-census { margin-top: 3px; color: rgba(var(--ink), .46); }
.nb-census:empty { display: none; }
.nb-views { display: flex; flex-wrap: wrap; margin: 10px 0 -6px -7px; }
.nb-view { padding: 6px 7px; font-size: 8.5px; letter-spacing: .2em; white-space: nowrap; color: rgba(var(--ink), .56); }
.nb-view b { margin-right: .6em; font-weight: 500; color: rgba(var(--ink), .36); }
.nb-view.nb-on { color: rgba(var(--ink), .98); }
.nb-view.nb-on b { color: rgba(var(--ink), .62); }
.nb-time {
  right: calc(var(--pad) + env(safe-area-inset-right, 0px));
  bottom: calc(var(--pad) + env(safe-area-inset-bottom, 0px));
  width: calc(var(--lab) + var(--out) + 308px);
  display: grid;
  grid-template-columns: var(--lab) minmax(0, 1fr) var(--out);
  column-gap: 10px;
  align-items: center;
}
.nb-lab {
  height: var(--rh);
  font-size: 8.5px;
  line-height: var(--rh);
  letter-spacing: .18em;
  text-align: right;
  white-space: nowrap;
  color: rgba(var(--ink), .5);
}
.nb-lab.nb-on { color: rgba(var(--ink), .94); }
.nb-lab.nb-top { position: relative; top: 1px; height: 22px; line-height: 22px; margin-bottom: 3px; }
.nb-head { display: flex; align-items: center; height: 22px; margin-bottom: 3px; white-space: nowrap; }
.nb-read { display: flex; align-items: baseline; }
.nb-clock { font-size: 11px; letter-spacing: .1em; color: rgba(var(--ink), .96); }
.nb-total { margin-left: .6em; font-size: 9px; letter-spacing: .1em; color: rgba(var(--ink), .46); }
.nb-state { margin-left: 1.8em; font-size: 8.5px; letter-spacing: .24em; color: rgba(var(--ink), .6); opacity: 0; }
.nb-paused .nb-state { opacity: 1; }
.nb-ctl { display: flex; align-items: center; margin: 0 -7px 0 auto; }
.nb-pp { display: grid; place-items: center; width: 24px; height: 22px; margin-right: 2px; color: rgba(var(--ink), .74); }
.nb-pp i { display: block; box-sizing: border-box; width: 6px; height: 8px; border: solid currentColor; border-width: 0 2px; }
.nb-paused .nb-pp i { width: 0; height: 0; border-width: 4px 0 4px 7px; border-color: transparent transparent transparent currentColor; }
.nb-br { padding: 4px 3px 5px 7px; font-size: 10px; letter-spacing: 0; color: rgba(var(--ink), .46); }
.nb-br + .nb-speed + .nb-br { padding: 4px 7px 5px 3px; }
.nb-speed { min-width: 1.9em; text-align: center; font-size: 9px; letter-spacing: .04em; color: rgba(var(--ink), .58); }
.nb-fast .nb-speed { color: rgba(var(--ink), .96); }
.nb-track { position: relative; height: var(--rh); overflow: hidden; }
.nb-bar { position: absolute; left: 0; right: 0; top: 4px; height: 3px; }
.nb-wire { position: absolute; left: 0; right: 0; top: 5px; height: 1px; background: rgba(var(--ink), .2); }
.nb-stop { position: absolute; top: 4px; height: 3px; }
.nb-run { position: relative; align-self: stretch; }
.nb-play {
  position: absolute;
  left: 0;
  top: -4px;
  bottom: -4px;
  width: 1px;
  background: rgba(255, 246, 232, .96);
  box-shadow: 0 0 6px rgba(255, 232, 196, .6);
  will-change: transform;
}
.nb-play::before { content: ''; position: absolute; left: -1px; top: -2px; width: 3px; height: 3px; background: inherit; }
.nb-ticks { position: relative; height: 3px; margin-top: 3px; }
.nb-ticks i { position: absolute; top: 0; width: 1px; height: 3px; background: rgba(var(--ink), .4); }
.nb-out {
  display: flex;
  align-items: center;
  gap: 6px;
  height: var(--rh);
  font-size: 9.5px;
  line-height: var(--rh);
  letter-spacing: .06em;
  white-space: nowrap;
  color: rgba(var(--ink), .7);
}
.nb-out.nb-on { color: rgba(var(--ink), .98); }
.nb-dot {
  flex: none;
  box-sizing: border-box;
  width: 5px;
  height: 5px;
  border: 1px solid currentColor;
  border-radius: 50%;
  color: var(--c, rgba(var(--ink), .5));
  opacity: .8;
}
.nb-dot.nb-lit { background: currentColor; box-shadow: 0 0 7px currentColor; opacity: 1; }
.nb-hint {
  position: absolute;
  left: 50%;
  top: calc(var(--pad) + env(safe-area-inset-top, 0px));
  transform: translateX(-50%);
  font-size: 9px;
  letter-spacing: .22em;
  white-space: nowrap;
  color: rgba(var(--ink), .68);
  opacity: 0;
  transition: opacity 1.6s ease;
}
.nb-hint.nb-on { opacity: 1; transition: none; }
.nb-hint span { white-space: nowrap; }
@media (min-width: 1340px) {
  .nb-hint { top: auto; bottom: calc(var(--pad) + env(safe-area-inset-bottom, 0px)); }
}
@media (max-width: 720px) {
  .nb-hud { --pad: 18px; --lab: 42px; --out: 42px; }
  .nb-hud::before { top: 0; bottom: auto; width: 100%; height: 210px; background: linear-gradient(to bottom, rgba(5, 7, 11, .7), rgba(5, 7, 11, 0)); }
  .nb-hud::after { width: 100%; height: 230px; background: linear-gradient(to top, rgba(5, 7, 11, .74), rgba(5, 7, 11, 0)); }
  .nb-cap { bottom: auto; top: calc(var(--pad) + env(safe-area-inset-top, 0px)); }
  .nb-views { margin-left: -5px; }
  .nb-view { padding: 7px 5px; letter-spacing: .16em; }
  .nb-time { left: calc(var(--pad) + env(safe-area-inset-left, 0px)); width: auto; }
  .nb-hint {
    top: auto;
    bottom: calc(var(--pad) + 106px + env(safe-area-inset-bottom, 0px));
    width: calc(100% - 2 * var(--pad));
    white-space: normal;
    text-align: center;
    text-wrap: balance;
    line-height: 1.9;
  }
}
`;

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function place(node, row, column) {
  node.style.gridRow = row;
  node.style.gridColumn = column;
  return node;
}

function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function hexColor(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function rgba(hex, a) {
  return `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;
}

function speedLabel(v) {
  return `×${FRACTIONS[v] || Number(v.toFixed(2))}`;
}

function count(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
  if (!v || typeof v !== 'object') return null;
  for (const key of ['count', 'total', 'now', 'alive', 'current', 'size', 'length']) {
    if (Number.isFinite(v[key])) return Math.round(v[key]);
  }
  return null;
}

export default async function hud(ctx) {
  const { config, timetable, query } = ctx;
  const T = ctx.T;
  const S = config.SIGNAL;
  const lines = [config.LINES.l1, config.LINES.l2];
  const score = [
    { id: 'ew', kind: 'signal', label: 'e–w', start: 0 },
    { id: 'ns', kind: 'signal', label: 'n–s', start: S.cycle / 2 },
    ...lines.map((line) => ({ id: line.id, kind: 'train', label: `line ${line.name}`, line })),
  ];
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const hintMode = query.get('hint');
  const state = {
    paused: query.get('pause') === '1',
    hidden: false,
    hintLeft: 0,
    gestures: false,
    keyed: false,
    view: -1,
    viewHold: 0,
    width: 0,
    pollView: 1,
    pollCensus: 1,
    pollStats: 9,
    census: '',
    summary: null,
    said: '',
  };
  const cache = { sec: -1, x: -1, speed: -1 };

  function setPaused(v) {
    const c = window.__city;
    state.paused = c ? !!c.pause(v) : !!v;
    if (dom) dom.root.classList.toggle('nb-paused', state.paused);
  }

  function nudgeSpeed(factor) {
    const c = window.__city;
    if (c) c.speed(Math.max(SPEED.min, Math.min(SPEED.max, c.speed() * factor)));
  }

  function markView() {
    if (dom) dom.views.forEach((b, i) => b.classList.toggle('nb-on', i === state.view));
  }

  function fly(i) {
    const cam = ctx.service('camera');
    const view = VIEWS[i];
    if (!view || !cam || !cam.flyTo || !cam.presets || !cam.presets[view.preset]) return;
    cam.flyTo(view.preset, FLY);
    state.view = i;
    state.viewHold = FLY + 0.4;
    markView();
  }

  function matchView() {
    const cam = ctx.service('camera');
    if (!cam || !cam.pose || !cam.presets) return -1;
    const pose = cam.pose();
    const home = config.CAMERA;
    for (let i = 0; i < VIEWS.length; i++) {
      const p = cam.presets[VIEWS[i].preset];
      if (!p) continue;
      const at = p.target || home.target;
      const el0 = p.el === undefined ? home.elevation : p.el;
      const ratio = p.dist !== undefined ? pose.dist / p.dist : pose.zoom / (p.zoom === undefined ? 1 : p.zoom);
      const shift = Math.hypot(pose.target[0] - at[0], pose.target[1] - at[1], pose.target[2] - at[2]);
      if (shift < 1.5 && Math.abs(pose.el - el0) < 2.5 && Math.abs(ratio - 1) < 0.06) return i;
    }
    return -1;
  }

  function toggleHud() {
    if (!dom) return;
    state.hidden = !state.hidden;
    dom.root.classList.toggle('nb-off', state.hidden);
    dom.root.setAttribute('aria-hidden', String(state.hidden));
  }

  function say(text, seconds, gestures) {
    if (!dom || hintMode === '0') return;
    if (state.said !== text) {
      state.said = text;
      const parts = text.split(' · ');
      dom.hint.textContent = '';
      parts.forEach((part, i) => {
        if (i) dom.hint.append(' ');
        dom.hint.appendChild(el('span', '', i < parts.length - 1 ? `${part} ·` : part));
      });
    }
    dom.hint.classList.add('nb-on');
    state.hintLeft = seconds;
    state.gestures = !!gestures;
  }

  function hush() {
    if (!dom) return;
    dom.hint.classList.remove('nb-on');
    state.hintLeft = 0;
    state.gestures = false;
  }

  function onPointer() {
    if (state.gestures && hintMode !== '1') hush();
  }

  function onKey(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''))) return;
    const key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key || '';
    let known = true;
    if (e.code === 'Space' || key === ' ') {
      e.preventDefault();
      if (!e.repeat) setPaused(!state.paused);
    } else if (key === 'h') {
      if (!e.repeat) toggleHud();
    } else if (key === 'r') {
      if (!e.repeat) fly(0);
    } else if (key === '[' || e.code === 'BracketLeft') {
      nudgeSpeed(0.5);
    } else if (key === ']' || e.code === 'BracketRight') {
      nudgeSpeed(2);
    } else if (key.length === 1 && key >= '1' && key <= '6') {
      if (!e.repeat) fly(Number(key) - 1);
    } else {
      known = false;
    }
    if (e.repeat || state.hidden || key === 'h') return;
    if (known ? !state.keyed : key.length === 1) say(KEYS, HINT.keys, false);
    else if (state.gestures && hintMode !== '1') hush();
    if (known) state.keyed = true;
  }

  function signalBands(start) {
    const at = (x) => `${((x / S.cycle) * 100).toFixed(4)}%`;
    const spans = [];
    const span = (lamp, a, b) => {
      if (b > a) spans.push(`${BAND[lamp]} ${at(a)} ${at(b)}`);
    };
    span('R', 0, start);
    span('G', start, start + S.green);
    span('Y', start + S.green, start + S.green + S.yellow);
    span('R', start + S.green + S.yellow, S.cycle);
    return `linear-gradient(90deg, ${spans.join(', ')})`;
  }

  function stopMarks(track, line) {
    const span = TAIL + line.dwell + TAIL;
    const a = `${((TAIL / span) * 100).toFixed(3)}%`;
    const b = `${(((TAIL + line.dwell) / span) * 100).toFixed(3)}%`;
    const solid = rgba(line.color, 1);
    const soft = rgba(line.color, 0.9);
    const none = rgba(line.color, 0);
    const art = `linear-gradient(90deg, transparent ${a}, ${solid} ${a} ${b}, transparent ${b}), linear-gradient(90deg, ${none}, ${soft} ${a} ${b}, ${none}) 0 1px / 100% 1px no-repeat`;
    for (const stop of timetable.stopsIn(line.id)) {
      for (const shift of [-T, 0, T]) {
        const from = stop - TAIL + shift;
        if (from >= T || from + span <= 0) continue;
        const mark = el('i', 'nb-stop');
        mark.style.left = `${((from / T) * 100).toFixed(4)}%`;
        mark.style.width = `${((span / T) * 100).toFixed(4)}%`;
        mark.style.background = art;
        track.appendChild(mark);
      }
    }
  }

  function button(cls, label, action, text) {
    const b = el('span', `nb-btn ${cls}`, text);
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', label);
    b.title = label;
    b.addEventListener('click', action);
    return b;
  }

  function build() {
    const style = el('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const root = el('div', 'nb-hud');
    root.classList.toggle('nb-paused', state.paused);

    const cap = el('div', 'nb-cap');
    const census = el('div', 'nb-census');
    const viewRow = el('div', 'nb-views');
    const views = VIEWS.map((view, i) => {
      const b = button('nb-view', `view ${view.label} (${i + 1})`, () => fly(i));
      b.append(el('b', '', String(i + 1)), view.label);
      viewRow.appendChild(b);
      return b;
    });
    cap.append(
      el('i', 'nb-rule'),
      el('div', 'nb-title', 'Night Block'),
      el('div', 'nb-sub', `cutaway diorama · loop ${clock(T)}`),
      census,
      viewRow,
    );

    const time = el('div', 'nb-time');
    const head = place(el('div', 'nb-head'), '1', '2 / 4');
    const read = el('span', 'nb-read');
    const clockEl = el('span', 'nb-clock', clock(0));
    read.append(clockEl, el('span', 'nb-total', `/ ${clock(T)}`), el('span', 'nb-state', 'paused'));
    const ctl = el('span', 'nb-ctl');
    const pp = button('nb-pp', 'pause or resume (space)', () => setPaused(!state.paused));
    pp.appendChild(el('i'));
    const speed = el('span', 'nb-speed', speedLabel(1));
    ctl.append(pp, button('nb-br', 'slower ([)', () => nudgeSpeed(0.5), '['), speed, button('nb-br', 'faster (])', () => nudgeSpeed(2), ']'));
    head.append(read, ctl);
    time.append(place(el('div', 'nb-lab nb-top', 'loop'), '1', '1'), head);

    const rows = score.map((row, i) => {
      const r = String(i + 2);
      const lab = place(el('div', 'nb-lab', row.label), r, '1');
      const track = place(el('div', 'nb-track'), r, '2');
      const out = place(el('div', 'nb-out'), r, '3');
      const dot = el('i', 'nb-dot');
      const num = el('span', 'nb-num', clock(0));
      out.append(dot, num);
      if (row.kind === 'signal') {
        const bar = el('i', 'nb-bar');
        bar.style.background = `${signalBands(row.start)} 0 0 / ${((S.cycle / T) * 100).toFixed(4)}% 100% repeat-x`;
        track.appendChild(bar);
        dot.classList.add('nb-lit');
      } else {
        track.appendChild(el('i', 'nb-wire'));
        stopMarks(track, row.line);
        dot.style.setProperty('--c', hexColor(row.line.color));
      }
      time.append(lab, track, out);
      return { ...row, lab, out, dot, num, lamp: '', here: null, left: -1 };
    });

    const run = place(el('div', 'nb-run'), `2 / ${score.length + 2}`, '2');
    const play = el('i', 'nb-play');
    run.appendChild(play);
    const ticks = place(el('div', 'nb-ticks'), String(score.length + 2), '2');
    for (let s = 0; s < T; s += 60) {
      const tick = el('i');
      tick.style.left = `${((s / T) * 100).toFixed(4)}%`;
      ticks.appendChild(tick);
    }
    const last = el('i');
    last.style.right = '0';
    ticks.appendChild(last);
    time.append(run, ticks);

    const hint = el('div', 'nb-hint');
    root.append(cap, time, hint);
    ctx.canvas.insertAdjacentElement('afterend', root);
    return { root, census, views, clock: clockEl, speed, rows, run, play, hint };
  }

  function measure() {
    state.width = dom.run.getBoundingClientRect().width;
    cache.x = -1;
  }

  function summary(name, keys) {
    if (!ctx.modules.has(name) || !state.summary) return null;
    const m = state.summary.modules && state.summary.modules[name];
    if (!m) return null;
    for (const key of keys) {
      const n = count(m[key]);
      if (n !== null) return n;
    }
    return null;
  }

  function census(real) {
    let folk = null;
    let cars = null;
    try {
      const crowd = ctx.service('crowd');
      const people = ctx.service('people');
      const traffic = ctx.service('traffic');
      if (crowd && typeof crowd.population === 'function') folk = count(crowd.population());
      if (folk === null && people && people.count > 0) folk = count(people.count);
      if (traffic && typeof traffic.count === 'function') cars = count(traffic.count());
      const missing = (folk === null && ctx.modules.has('sim/crowd')) || (cars === null && ctx.modules.has('sim/traffic'));
      state.pollStats += real;
      if (missing && window.__city && (real === 0 || state.pollStats >= 2)) {
        state.pollStats = 0;
        state.summary = window.__city.stats();
      }
      if (folk === null) folk = summary('sim/crowd', ['population', 'people', 'alive', 'count']);
      if (cars === null) cars = summary('sim/traffic', ['vehicles', 'alive', 'count']);
    } catch (err) {
      folk = null;
      cars = null;
    }
    const parts = [];
    if (folk !== null) parts.push(`${folk} people`);
    if (cars !== null) parts.push(`${cars} vehicles`);
    const text = parts.join(' · ');
    if (text !== state.census) {
      state.census = text;
      dom.census.textContent = text;
    }
  }

  function frame(t, dt, alpha, real) {
    const c = window.__city;
    const speed = c ? c.speed() : 1;
    if (real > 0 && speed > 0) {
      const paused = !(dt > 0);
      if (paused !== state.paused) {
        state.paused = paused;
        dom.root.classList.toggle('nb-paused', paused);
      }
    }
    if (speed !== cache.speed) {
      cache.speed = speed;
      dom.speed.textContent = speedLabel(speed);
      dom.root.classList.toggle('nb-fast', speed !== 1);
    }

    if (!(state.width > 0)) measure();
    const loop = timetable.mod(t, T);
    const sec = Math.floor(loop + 1e-6);
    if (sec !== cache.sec) {
      cache.sec = sec;
      dom.clock.textContent = clock(sec);
    }
    const dpr = window.devicePixelRatio || 1;
    const x = Math.round((loop / T) * state.width * dpr) / dpr;
    if (x !== cache.x) {
      cache.x = x;
      dom.play.style.transform = `translateX(${x}px)`;
    }

    const sig = timetable.signalAt(t);
    for (const row of dom.rows) {
      let left = 0;
      if (row.kind === 'signal') {
        const lamp = sig[row.id];
        const u = timetable.mod(t - row.start, S.cycle);
        left = (lamp === 'G' ? S.green : lamp === 'Y' ? S.green + S.yellow : S.cycle) - u;
        if (lamp !== row.lamp) {
          row.lamp = lamp;
          row.dot.style.setProperty('--c', LAMP[lamp]);
          row.lab.classList.toggle('nb-on', lamp === 'G');
        }
      } else {
        const train = timetable.trainAt(row.id, t);
        const here = train.phase === 'dwell';
        left = here ? train.departTime - t : timetable.nextStop(row.id, t) - t;
        if (here !== row.here) {
          row.here = here;
          row.dot.classList.toggle('nb-lit', here);
          row.lab.classList.toggle('nb-on', here);
          row.out.classList.toggle('nb-on', here);
        }
      }
      const whole = Math.max(0, Math.ceil(left - 1e-6));
      if (whole !== row.left) {
        row.left = whole;
        row.num.textContent = clock(whole);
      }
    }

    if (state.hintLeft > 0 && real > 0) {
      state.hintLeft -= real;
      if (state.hintLeft <= 0) hush();
    }
    state.viewHold = Math.max(0, state.viewHold - real);
    state.pollView += real;
    if (real === 0 || state.pollView >= 0.2) {
      state.pollView = 0;
      if (state.viewHold === 0) {
        const v = matchView();
        if (v !== state.view) {
          state.view = v;
          markView();
        }
      }
    }
    state.pollCensus += real;
    if (real === 0 || state.pollCensus >= 0.5) {
      state.pollCensus = 0;
      census(real === 0 ? 0 : 0.5);
    }
  }

  const dom = query.get('hud') === '0' ? null : build();
  window.addEventListener('keydown', onKey);
  if (!dom) {
    return {
      stats() {
        return { shown: false, paused: state.paused };
      },
    };
  }

  window.addEventListener('pointerdown', onPointer, { capture: true, passive: true });
  window.addEventListener('wheel', onPointer, { capture: true, passive: true });
  ctx.on('resize', measure);
  measure();
  say(coarse ? GESTURES.touch : GESTURES.mouse, hintMode === '1' ? Infinity : HINT.first, true);

  return {
    frame,
    stats() {
      return {
        shown: !state.hidden,
        paused: state.paused,
        speed: cache.speed,
        view: state.view < 0 ? null : VIEWS[state.view].preset,
        hint: dom.hint.classList.contains('nb-on'),
        census: state.census,
      };
    },
  };
}
