import { Color, Vector3 } from 'three';
import { LIGHT_BUDGET } from '../config.js';

export const ZONE_CAPS = { street: 32, concourse: 24, line1: 20, line2: 24 };

const tmp = new Vector3();

class LightSet {
  constructor(name, max) {
    this.name = name;
    this.max = max;
    this.lights = [];
    this.dropped = 0;
    this.uniforms = {
      uZLCount: { value: 0 },
      uZLPos: { value: new Float32Array(max * 4) },
      uZLCol: { value: new Float32Array(max * 4) },
      uZLDir: { value: new Float32Array(max * 4) },
    };
  }

  update(camera) {
    const view = camera.matrixWorldInverse;
    const pos = this.uniforms.uZLPos.value;
    const col = this.uniforms.uZLCol.value;
    const dir = this.uniforms.uZLDir.value;
    let n = 0;
    let dropped = 0;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      if (!l.visible || l.intensity <= 0) continue;
      if (n >= this.max) {
        dropped++;
        continue;
      }
      const o = n * 4;
      tmp.copy(l.position).applyMatrix4(view);
      pos[o] = tmp.x;
      pos[o + 1] = tmp.y;
      pos[o + 2] = tmp.z;
      pos[o + 3] = l.cutoff;
      col[o] = l.color.r * l.intensity;
      col[o + 1] = l.color.g * l.intensity;
      col[o + 2] = l.color.b * l.intensity;
      col[o + 3] = l.penumbraCos;
      if (l.direction) {
        tmp.copy(l.direction).transformDirection(view);
        dir[o] = tmp.x;
        dir[o + 1] = tmp.y;
        dir[o + 2] = tmp.z;
        dir[o + 3] = l.coneCos;
      } else {
        dir[o] = 0;
        dir[o + 1] = -1;
        dir[o + 2] = 0;
        dir[o + 3] = -2;
      }
      n++;
    }
    this.uniforms.uZLCount.value = n;
    this.dropped = dropped;
  }
}

export function createLightRegistry() {
  const sets = {};
  for (const zone of Object.keys(ZONE_CAPS)) sets[zone] = new LightSet(zone, ZONE_CAPS[zone]);
  const warned = {};
  const budgeted = new Set();
  for (const zone of Object.keys(LIGHT_BUDGET)) for (const name of Object.keys(LIGHT_BUDGET[zone])) budgeted.add(name);
  let owner = null;

  function setOwner(name) {
    owner = name === undefined || name === null ? null : String(name);
  }

  function owned(set, name) {
    let n = 0;
    for (let i = 0; i < set.lights.length; i++) if (set.lights[i].owner === name) n++;
    return n;
  }

  function add(spec) {
    const set = sets[spec.zone];
    if (!set) throw new Error(`unknown light zone ${spec.zone}`);
    const p = spec.position || spec.pos || [0, 0, 0];
    const light = {
      zone: spec.zone,
      name: spec.name || '',
      owner: owner === null ? 'runtime' : owner,
      priority: spec.priority === true,
      position: Array.isArray(p) ? new Vector3(p[0], p[1], p[2]) : p.clone(),
      color: spec.color && spec.color.isColor ? spec.color.clone() : new Color(spec.color === undefined ? 0xffffff : spec.color),
      intensity: spec.intensity === undefined ? 1 : spec.intensity,
      cutoff: spec.cutoff === undefined ? 12 : spec.cutoff,
      direction: null,
      coneCos: -2,
      penumbraCos: 1,
      visible: spec.visible !== false,
      setSpot(direction, angle = 0.6, penumbra = 0.35) {
        const d = Array.isArray(direction) ? new Vector3(direction[0], direction[1], direction[2]) : direction.clone();
        light.direction = d.normalize();
        light.coneCos = Math.cos(angle);
        light.penumbraCos = Math.cos(angle * (1 - penumbra));
        return light;
      },
      remove() {
        const i = set.lights.indexOf(light);
        if (i >= 0) set.lights.splice(i, 1);
      },
    };
    if (spec.direction || spec.dir) light.setSpot(spec.direction || spec.dir, spec.angle, spec.penumbra);
    if (light.priority) {
      let at = 0;
      while (at < set.lights.length && set.lights[at].priority) at++;
      set.lights.splice(at, 0, light);
    } else {
      set.lights.push(light);
    }
    if (set.lights.length > set.max && !warned[spec.zone]) {
      warned[spec.zone] = true;
      console.warn(`light zone ${spec.zone} holds ${set.lights.length} lights, capacity ${set.max}`);
    }
    if (budgeted.has(light.owner)) {
      const budget = (LIGHT_BUDGET[spec.zone] && LIGHT_BUDGET[spec.zone][light.owner]) || 0;
      const count = owned(set, light.owner);
      const key = `${light.owner}|${spec.zone}`;
      if (count > budget && !warned[key]) {
        warned[key] = true;
        console.warn(`light budget: ${light.owner} holds ${count} lights in zone ${spec.zone}, budget ${budget}`);
      }
    }
    return light;
  }

  function mute(name) {
    let n = 0;
    for (const zone in sets) {
      const list = sets[zone].lights;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].owner === name) {
          list.splice(i, 1);
          n++;
        }
      }
    }
    return n;
  }

  function update(camera) {
    for (const zone in sets) sets[zone].update(camera);
  }

  function attenuation(d, cutoff) {
    const fall = 1 / Math.max(d * d, 0.01);
    const r = d / cutoff;
    const w = Math.max(0, Math.min(1, 1 - r * r * r * r));
    return fall * w * w;
  }

  function sample(zone, x, y, z, out) {
    const set = sets[zone];
    let r = 0;
    let g = 0;
    let b = 0;
    let dx = 0;
    let dy = 0;
    let dz = 0;
    let wsum = 0;
    if (set) {
      const list = set.lights;
      let used = 0;
      for (let i = 0; i < list.length && used < set.max; i++) {
        const l = list[i];
        if (!l.visible || l.intensity <= 0) continue;
        used++;
        const vx = l.position.x - x;
        const vy = l.position.y - y;
        const vz = l.position.z - z;
        const d2 = vx * vx + vy * vy + vz * vz;
        if (d2 >= l.cutoff * l.cutoff) continue;
        const d = Math.sqrt(d2) + 1e-4;
        let a = attenuation(d, l.cutoff) * l.intensity;
        if (l.direction && l.coneCos > -1.5) {
          const c = -(vx * l.direction.x + vy * l.direction.y + vz * l.direction.z) / d;
          const s = Math.max(0, Math.min(1, (c - l.coneCos) / Math.max(1e-5, l.penumbraCos - l.coneCos)));
          a *= s * s * (3 - 2 * s);
        }
        if (a <= 0) continue;
        r += l.color.r * a;
        g += l.color.g * a;
        b += l.color.b * a;
        const w = a * (0.2126 * l.color.r + 0.7152 * l.color.g + 0.0722 * l.color.b);
        dx += (vx / d) * w;
        dy += (vy / d) * w;
        dz += (vz / d) * w;
        wsum += w;
      }
    }
    const len = Math.hypot(dx, dy, dz);
    out.r = r;
    out.g = g;
    out.b = b;
    out.dx = len > 0 ? dx / len : 0;
    out.dy = len > 0 ? dy / len : 1;
    out.dz = len > 0 ? dz / len : 0;
    out.f = wsum > 0 ? len / wsum : 0;
    return out;
  }

  function stats() {
    const o = {};
    for (const zone in sets) {
      const byOwner = {};
      for (const l of sets[zone].lights) byOwner[l.owner] = (byOwner[l.owner] || 0) + 1;
      o[zone] = { lights: sets[zone].lights.length, active: sets[zone].uniforms.uZLCount.value, max: sets[zone].max, dropped: sets[zone].dropped, byOwner };
    }
    return o;
  }

  return { sets, add, update, sample, stats, setOwner, mute };
}
