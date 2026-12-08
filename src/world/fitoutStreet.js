import { BANKS, BLOCK, LEVEL } from '../config.js';
import { CASE, KERB, STEEL, STEEL_DARK, glassRun, hdr } from './fitoutKit.js';

export function buildStreet(ctx, kit, art) {
  const { palette, lights, voids } = ctx;
  const ys = LEVEL.street;
  const cool = palette.kelvin(5600);
  let added = 0;

  for (const id of ['A', 'B']) {
    const bank = BANKS[id];
    const swap = bank.axis === 'z';
    const w = kit.wing('street', swap);
    const v = voids.voidById(id === 'A' ? 'stairA' : 'stairB');
    const aOpen = swap ? v.min[2] : v.min[0];
    const aEnd = swap ? v.max[2] : v.max[0];
    const cEdge = swap ? v.min[0] : v.min[2];

    glassRun(w, aOpen, cEdge + 0.05, aEnd, cEdge + 0.05, ys, { t: 0.1, base: 0.3, baseColor: KERB, pitch: 1.9 });
    glassRun(w, aEnd - 0.06, cEdge, aEnd - 0.06, BLOCK.over, ys, { t: 0.12, base: 0.3, baseColor: KERB, pitch: 1.5, stop: BLOCK.half - 0.06 });

    const pa = aEnd + 0.25;
    const pc = cEdge + 0.5;
    const pylon = art.slots[`pyl${id}`];
    w.box('paint', pa, ys + 0.06, pc, 0.3, 0.12, 1.0, 0x3b3f44);
    w.box('paint', pa, ys + 2.2, pc, 0.2, 4.16, 0.92, 0x101317);
    for (const e of [-1, 1]) {
      w.box('steel', pa, ys + 2.2, pc + e * 0.475, 0.24, 4.2, 0.03, STEEL);
      w.lamp(pa, ys + 2.3, pc + e * 0.492, 0.05, 3.7, 0.008, hdr(cool, 2.2));
    }
    w.box('steel', pa, ys + 4.31, pc, 0.24, 0.06, 0.98, STEEL);
    w.face(pylon, pa + 0.102, ys + 2.25, pc, 1, 0, 0.8, 3.9, 1.25);
    w.face(pylon, pa - 0.102, ys + 2.25, pc, -1, 0, 0.8, 3.9, 1.25);

    const ga = aOpen - 0.11;
    const c0 = cEdge + 0.05;
    const c1 = BLOCK.half - 0.05;
    const mid = (c0 + c1) / 2;
    const sign = art.slots[`ent${id}`];
    for (const c of [c0, c1]) w.box('steel', ga, ys + 1.65, c, 0.08, 3.3, 0.08, STEEL_DARK);
    w.span('paint', ga - 0.08, ys + 2.7, c0 - 0.04, ga + 0.08, ys + 3.3, c1 + 0.04, CASE);
    w.face(sign, ga + 0.083, ys + 3.0, mid, 1, 0, 4.3, 0.5, 2.2);
    w.face(sign, ga - 0.083, ys + 3.0, mid, -1, 0, 4.3, 0.5, 2.2);
    w.lamp(ga, ys + 2.694, mid, 0.07, 0.014, 3.6, hdr(cool, 3));

    lights.add({ zone: 'street', position: w.pt(ga + 0.35, ys + 2.62, mid), color: cool, intensity: 26, cutoff: 6.5, direction: [0, -1, 0], angle: 1.05, penumbra: 0.55, name: 'fitout-landing' });
    lights.add({ zone: 'street', position: w.pt(ga + 0.25, ys + 2.62, mid), color: cool, intensity: 70, cutoff: 10.5, direction: w.vec(0.8, -0.6, 0), angle: 0.6, penumbra: 0.6, name: 'fitout-flight' });
    added += 2;
  }

  return { lights: added };
}
