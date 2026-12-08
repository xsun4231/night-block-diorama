const RATE = 60;
const QUEUED = 3;
const LIMIT = 6;
const PATTERNS = [[1, 1], [2, 0], [1, 0], [0, 1], [2, 1]];
const WEIGHTS = [0.45, 0.15, 0.1, 0.1, 0.2];

export function buildSchedule(rng, config, palette) {
  const { APPROACHES, SIGNAL, TRAFFIC, T } = config;
  const loopSteps = Math.round(T * RATE);
  const cycles = Math.round(T / SIGNAL.cycle);
  const entries = [];

  APPROACHES.forEach((ap, ai) => {
    const yellow = (ap.road === 'ew' ? 0 : SIGNAL.cycle / 2) + SIGNAL.green;
    const curbIndex = ap.lanes.length - 1;
    const busAt = {};
    const modes = rng.shuffle(['first', 'second', 'green']);
    const offset = rng.int(0, 1);
    for (let i = 0; i < TRAFFIC.busPerApproachPerLoop; i++) busAt[(offset + i * 2) % cycles] = modes[i % modes.length];
    const curbCars = cycles * TRAFFIC.perLanePerCycle - TRAFFIC.busPerApproachPerLoop;
    const turners = Math.min(cycles, Math.round(TRAFFIC.rightTurnShare * curbCars));
    const order = rng.shuffle(Array.from({ length: cycles }, (_, i) => i));
    const turnCycles = new Set(order.slice(0, turners));

    for (let li = 0; li < ap.lanes.length; li++) {
      const curb = li === curbIndex;
      const plan = [];
      for (let c = 0; c < cycles; c++) {
        const bus = curb ? busAt[c] : undefined;
        const queuedBus = bus === 'first' || bus === 'second';
        const turner = curb && turnCycles.has(c);
        const pattern = rng.weighted(PATTERNS, WEIGHTS);
        let nPre = pattern[0];
        let nPost = pattern[1];
        if (queuedBus) nPre = Math.min(nPre, 1);
        if (bus === 'green') {
          nPost = turner ? 2 : Math.max(nPost, 1);
          nPre = Math.min(nPre, 3 - nPost);
        }
        plan.push({ bus, queuedBus, turner, nPre, nPost });
      }
      for (let c = 0; c < cycles; c++) {
        const before = plan[(c + cycles - 1) % cycles].nPost;
        plan[c].nPre = Math.max(0, Math.min(plan[c].nPre, LIMIT - QUEUED - before));
      }

      for (let c = 0; c < cycles; c++) {
        const { bus, queuedBus, turner, nPre, nPost } = plan[c];
        const Y = yellow + c * SIGNAL.cycle;
        const list = [];
        let t = Y + rng.range(-0.5, queuedBus ? 1.3 : 2.2);
        for (let i = 0; i < QUEUED; i++) {
          const isBus = (bus === 'first' && i === 0) || (bus === 'second' && i === 1);
          list.push({ t, bus: isBus });
          t += rng.range(2.0, 3.2) + (isBus ? 0.8 : 0);
        }
        if (nPre === 1) {
          list.push({ t: Y + rng.range(14, 27) });
        } else if (nPre === 2) {
          if (rng.chance(0.6)) {
            const a = Y + rng.range(14, 24);
            list.push({ t: a }, { t: a + rng.range(2.0, 3.0) });
          } else {
            list.push({ t: Y + rng.range(14, 19.5) }, { t: Y + rng.range(21.5, 27) });
          }
        }
        const last = turner ? 40.5 : 42;
        if (bus === 'green') {
          const a = Y + rng.range(32.5, 36);
          list.push({ t: a, bus: true });
          if (nPost === 2) list.push({ t: a + rng.range(2.6, 4.0) });
        } else if (nPost === 1) {
          list.push({ t: Y + rng.range(31, last) });
        } else if (nPost === 2) {
          const a = Y + rng.range(31, last - 3.2);
          list.push({ t: a }, { t: a + rng.range(2.0, 3.0) });
        }
        if (turner) list[list.length - 1].turn = true;
        for (const item of list) {
          const type = item.bus ? 'bus' : rng.chance(TRAFFIC.taxiShare) ? 'taxi' : 'car';
          const step = Math.round(item.t * RATE);
          entries.push({
            step: ((step % loopSteps) + loopSteps) % loopSteps,
            lane: ai * ap.lanes.length + li,
            type,
            model: type === 'bus' ? 2 : type === 'taxi' ? 0 : rng.int(0, 1),
            color: type === 'bus' ? rng.pick(palette.bus) : type === 'taxi' ? palette.taxi : rng.pick(palette.car),
            turn: item.turn === true,
            seed: rng.int(1, 999983),
          });
        }
      }
    }
  });

  entries.sort((a, b) => a.step - b.step || a.lane - b.lane);
  entries.forEach((e, i) => {
    e.index = i;
  });
  return entries;
}
