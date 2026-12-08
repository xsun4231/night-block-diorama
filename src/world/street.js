import { Group } from 'three';
import { STREET, STREET_LAMPS, lampHead } from '../config.js';
import { buildGround } from './streetGround.js';
import { buildFurniture } from './streetFurniture.js';

export default async function street(ctx) {
  const { lights, palette } = ctx;
  const group = new Group();
  group.name = 'street';
  const { ground, ironwork } = buildGround(ctx);
  const furniture = buildFurniture(ctx);
  group.add(ground, ironwork, furniture.group);
  const lamp = STREET.lamp;
  for (const l of STREET_LAMPS) {
    lights.add({
      zone: 'street',
      position: lampHead(l),
      color: palette.TONE.sodium,
      intensity: lamp.intensity,
      cutoff: lamp.cutoff,
      direction: [0, -1, 0],
      angle: lamp.angle,
      penumbra: lamp.penumbra,
      name: 'street-lamp',
    });
  }
  ctx.add(group, { freeze: true });
  return {
    stats() {
      return { lamps: STREET_LAMPS.length, furniture: furniture.counts };
    },
  };
}
