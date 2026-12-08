import { BufferGeometry, Float32BufferAttribute } from 'three';
import { TRACK } from '../config.js';
import { BULK, FLOOR, SILL, faceAt, roofAt } from './trainsBody.js';

const FONT = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';
const AXLE_Y = TRACK.railTop + TRACK.wheelRadius;
const WHEEL_Z = TRACK.gauge / 2 + 0.03;

function bogie(dark, pal, bx) {
  const R = TRACK.wheelRadius;
  for (const ax of [-1.05, 1.05]) {
    dark.cyl(bx + ax, AXLE_Y, 0, 0.075, 2 * WHEEL_Z, { axis: 'z', seg: 8, color: pal.gear });
    for (const s of [1, -1]) {
      dark.cyl(bx + ax, AXLE_Y, s * (WHEEL_Z - 0.005), R, 0.13, { axis: 'z', seg: 20, color: pal.wheel });
      dark.cyl(bx + ax, AXLE_Y, s * (WHEEL_Z - 0.085), R + 0.028, 0.03, { axis: 'z', seg: 20, color: pal.gear });
      dark.cyl(bx + ax, AXLE_Y, s * (WHEEL_Z + 0.07), 0.2, 0.03, { axis: 'z', seg: 12, color: pal.gearLight });
      dark.box(bx + ax, AXLE_Y, s * 1.02, 0.3, 0.26, 0.16, { color: pal.gearLight });
      dark.box(bx + ax, AXLE_Y + 0.2, s * 1.02, 0.16, 0.16, 0.14, { color: pal.gear });
    }
  }
  for (const s of [1, -1]) {
    dark.box(bx, AXLE_Y + 0.13, s * 1.02, 2.7, 0.14, 0.12, { color: pal.gear });
    dark.box(bx, AXLE_Y - 0.06, s * 1.02, 1.1, 0.26, 0.12, { color: pal.gear });
    dark.cyl(bx, SILL - 0.12, s * 0.98, 0.19, 0.26, { seg: 12, color: pal.rubber });
    dark.box(bx, 0.33, s * 1.2, 1.25, 0.06, 0.08, { color: pal.gearLight });
    dark.box(bx, 0.29, s * 1.3, 0.34, 0.05, 0.16, { color: pal.gear });
    for (const k of [-0.5, 0.5]) dark.box(bx + k, 0.36, s * 1.12, 0.05, 0.16, 0.2, { color: pal.gear });
  }
  dark.box(bx, AXLE_Y + 0.1, 0, 0.5, 0.22, 2.0, { color: pal.gear });
  for (const k of [-0.52, 0.52]) dark.box(bx + k, AXLE_Y - 0.02, 0, 0.5, 0.42, 0.95, { color: pal.gearLight });
}

function underframe(dark, pal, ox, flip) {
  const top = SILL + 0.01;
  const f = flip ? -1 : 1;
  const hang = (x, z, sx, sz, drop, color) => dark.box(ox + f * x, top - drop / 2, z, sx, drop, sz, { color });
  hang(-1.35, 0.72, 1.5, 0.82, 0.6, pal.gear);
  hang(-1.35, -0.72, 1.5, 0.82, 0.52, pal.gearLight);
  hang(0.45, -0.76, 1.3, 0.7, 0.6, pal.gear);
  hang(1.75, 0, 0.9, 1.9, 0.46, pal.gearLight);
  for (let i = 0; i < 7; i++) dark.box(ox + f * (-1.95 + i * 0.2), top - 0.3, -1.15, 0.04, 0.44, 0.06, { color: pal.gear });
  for (const z of [0.52, 0.94]) dark.cyl(ox + f * 0.45, 0.64, z, 0.17, 1.25, { axis: 'x', seg: 12, color: pal.gearLight });
  for (const x of [0.02, 0.88]) dark.box(ox + f * x, 0.78, 0.73, 0.06, 0.36, 0.84, { color: pal.gear });
  dark.box(ox, top - 0.07, 0, 6.2, 0.14, 0.5, { color: pal.gear });
  for (const s of [1, -1]) dark.box(ox, top - 0.05, s * 1.12, 4.6, 0.1, 0.1, { color: pal.gear });
}

function roofGear(shell, dark, pal, ox, cab) {
  for (const x of [-2.75, 2.75]) {
    shell.box(ox + x, roofAt(0.62) + 0.03, 0, 2.3, 0.16, 1.24, { color: pal.roofEdge });
    shell.box(ox + x, roofAt(0.62) + 0.085, 0, 2.1, 0.07, 1.0, { color: pal.roof });
    for (const k of [-0.55, 0.55]) dark.cyl(ox + x + k, roofAt(0.62) + 0.125, 0, 0.36, 0.02, { seg: 16, color: pal.gasket });
    for (const s of [1, -1]) dark.box(ox + x, roofAt(0.62) + 0.02, s * 0.66, 1.9, 0.1, 0.05, { color: pal.gasket });
  }
  for (let x = -4.9; x <= 4.91; x += 0.7) {
    if (Math.abs(Math.abs(x) - 2.75) < 1.25) continue;
    shell.box(ox + x, roofAt(0.45) + 0.008, 0, 0.05, 0.03, 0.9, { color: pal.roofEdge });
  }
  shell.box(ox, roofAt(0.3) + 0.02, 0, 1.6, 0.08, 0.5, { color: pal.roofEdge });
  if (cab) {
    const x = ox + cab * 4.0;
    dark.cyl(x, roofAt(0) + 0.035, 0.3, 0.06, 0.07, { seg: 8, color: pal.gasket });
    dark.box(x, roofAt(0) + 0.05, -0.3, 0.3, 0.1, 0.08, { color: pal.gasket });
  }
}

export function buildGear(kit, cars) {
  const { shell, dark, pal } = kit;
  cars.forEach((car, i) => {
    for (const k of [-3.6, 3.6]) bogie(dark, pal, car.ox + k);
    underframe(dark, pal, car.ox, i % 2 === 1);
    roofGear(shell, dark, pal, car.ox, car.cabPlus ? 1 : car.cabMinus ? -1 : 0);
  });
}

export function signTexture(ctx, line, name) {
  const hex = `#${line.color.toString(16).padStart(6, '0')}`;
  return ctx.text.canvasTexture(1024, 128, (g, w, h) => {
    g.fillStyle = '#05070a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = hex;
    g.beginPath();
    g.arc(78, h / 2, 50, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4f6f8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 78px ${FONT}`;
    g.fillText(line.name, 78, h / 2 + 5);
    g.fillStyle = hex;
    g.textAlign = 'left';
    g.font = `700 82px ${FONT}`;
    g.fillText(name, 160, h / 2 + 6, w - 190);
  });
}

export function beamOrigins() {
  const y = FLOOR + 0.275;
  return [1, -1].map((s) => [BULK + faceAt(s, y) + 0.05, y, s]);
}

export function coneGeometry(layers) {
  const around = 24;
  const along = 12;
  const pos = [];
  const nrm = [];
  const uv = [];
  const origins = beamOrigins();
  for (const layer of layers) {
    const slope = (layer.r1 - layer.r0) / layer.length;
    const len = Math.hypot(slope, 1);
    const vertex = (origin, tilt, i, j) => {
      const t = j / along;
      const a = (i / around) * Math.PI * 2;
      const r = layer.r0 + (layer.r1 - layer.r0) * t;
      const cy = Math.cos(a);
      const cz = Math.sin(a);
      const x = layer.length * t;
      pos.push(origin[0] + x, origin[1] + r * cy + tilt[0] * x, origin[2] + r * cz + tilt[1] * x);
      nrm.push(-slope / len, cy / len, cz / len);
      uv.push(t, layer.gain);
    };
    for (const s of [1, -1]) {
      const origin = origins[s > 0 ? 0 : 1];
      const tilt = [-0.035, s * 0.02];
      for (let j = 0; j < along; j++) {
        for (let i = 0; i < around; i++) {
          vertex(origin, tilt, i, j);
          vertex(origin, tilt, i + 1, j);
          vertex(origin, tilt, i + 1, j + 1);
          vertex(origin, tilt, i, j);
          vertex(origin, tilt, i + 1, j + 1);
          vertex(origin, tilt, i, j + 1);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}
