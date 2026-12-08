import { Color, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KELVIN } from '../config.js';
import { kelvin } from '../core/palette.js';

function nightRoom(cfg) {
  const room = new RoomEnvironment();
  let panel = 0;
  room.traverse((o) => {
    if (o.isPointLight) {
      o.color.copy(cfg.key);
      o.intensity = cfg.keyIntensity;
      return;
    }
    if (!o.isMesh) return;
    const m = o.material;
    if (m.isMeshLambertMaterial) {
      const p = cfg.panels[panel % cfg.panels.length];
      panel++;
      m.emissive.copy(p[0]);
      m.emissiveIntensity = p[1];
      if (p[2]) o.scale.multiplyScalar(p[2]);
    } else if (m.isMeshStandardMaterial) {
      m.color.copy(o.isInstancedMesh ? cfg.boxes : cfg.walls);
      m.roughness = 1;
      m.metalness = 0;
    }
  });
  return room;
}

export function createEnvironment(renderer) {
  const sodium = kelvin(KELVIN.sodium);
  const shop = kelvin(KELVIN.shop);
  const fluoro = kelvin(KELVIN.fluoro);
  const nightBlue = new Color().setRGB(0.1, 0.17, 0.42);

  const streetRoom = {
    key: nightBlue,
    keyIntensity: 130,
    walls: new Color().setRGB(0.05, 0.06, 0.09),
    boxes: new Color().setRGB(0.06, 0.055, 0.05),
    panels: [
      [sodium, 7.8],
      [shop, 7.8],
      [shop, 5.0, 0.58],
      [shop, 5.0, 0.47],
      [sodium, 5.6],
      [nightBlue, 0.45],
    ],
  };

  const underRoom = {
    key: fluoro,
    keyIntensity: 210,
    walls: new Color().setRGB(0.42, 0.46, 0.5),
    boxes: new Color().setRGB(0.3, 0.33, 0.36),
    panels: [
      [fluoro, 9],
      [fluoro, 9],
      [fluoro, 4],
      [fluoro, 8],
      [fluoro, 4],
      [fluoro, 22],
    ],
  };

  function bake(cfg, target) {
    const room = nightRoom(cfg);
    const pmrem = new PMREMGenerator(renderer);
    const fresh = pmrem.fromScene(room, 0.04);
    if (target) {
      pmrem.fromCubemap(fresh.texture, target);
      fresh.dispose();
    }
    room.dispose();
    pmrem.dispose();
    return target || fresh;
  }

  const streetTarget = bake(streetRoom);
  const underTarget = bake(underRoom);
  const street = streetTarget.texture;
  const under = underTarget.texture;

  const levels = { street: 1.0, concourse: 1.0, line1: 0.9, line2: 0.9 };

  return {
    street,
    under,
    levels,
    map(zone) {
      return zone === 'street' ? street : under;
    },
    intensity(zone) {
      return levels[zone] === undefined ? 1 : levels[zone];
    },
    refresh() {
      bake(streetRoom, streetTarget);
      bake(underRoom, underTarget);
    },
  };
}
