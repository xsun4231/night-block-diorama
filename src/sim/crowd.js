import { PEOPLE } from '../config.js';
import { buildGraph } from './navGraph.js';
import { buildPlan } from './crowdPlan.js';
import { createDraw } from './crowdDraw.js';
import { createSim } from './crowdSim.js';

export default async function crowd(ctx) {
  const nav = ctx.service('nav') || buildGraph(ctx.escalators);
  const plan = buildPlan(ctx, nav);
  const draw = createDraw(ctx, PEOPLE.max);
  const sim = createSim(ctx, plan, draw);

  ctx.provide('crowd', {
    crosswalk: sim.crosswalk,
    population: sim.population,
    get counters() {
      return sim.counters();
    },
  });

  return {
    step: sim.step,
    frame: sim.frame,
    stats() {
      return { trips: plan.trips.length, ...sim.stats() };
    },
  };
}
