import { Group } from 'three';
import { createKit } from './fitoutKit.js';
import { createArt, createScreen } from './fitoutArt.js';
import { buildGates } from './fitoutGates.js';
import { buildHall } from './fitoutHall.js';
import { buildSigns } from './fitoutSigns.js';
import { buildStreet } from './fitoutStreet.js';

export default async function fitout(ctx) {
  const group = new Group();
  group.name = 'fitout';
  const kit = createKit(ctx);
  const art = createArt(ctx);
  const screen = createScreen(ctx);
  const gates = buildGates(ctx, kit, art, group);
  const hall = buildHall(ctx, kit, art);
  const signs = buildSigns(ctx, kit, art);
  buildStreet(ctx, kit, art);
  const triangles = kit.finish(group, art.texture, screen.texture);
  ctx.add(group, { freeze: true });
  screen.draw(0);

  const api = {
    frame(t) {
      gates.frame(t);
      screen.draw(t);
    },
    stats() {
      const t = ctx.time.t;
      return { ...gates.stats(), signs: signs.signs, displays: signs.displays, pieces: hall.pieces, triangles, atlas: art.used, l1: screen.status('l1', t), l2: screen.status('l2', t) };
    },
  };
  if (ctx.debug.has('gates')) api.step = (t) => gates.demo(t);
  return api;
}
