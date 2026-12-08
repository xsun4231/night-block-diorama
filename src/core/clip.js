import { Plane, Vector3 } from 'three';
import { BLOCK } from '../config.js';

const h = BLOCK.half;

export const PLANES = {
  px: new Plane(new Vector3(-1, 0, 0), h),
  nx: new Plane(new Vector3(1, 0, 0), h),
  pz: new Plane(new Vector3(0, 0, -1), h),
  nz: new Plane(new Vector3(0, 0, 1), h),
};

export const CLIP = [PLANES.px, PLANES.nx, PLANES.pz, PLANES.nz];

export const FACES = [
  { key: 'px', plane: PLANES.px, normal: [1, 0, 0], axis: 'x', at: h },
  { key: 'nx', plane: PLANES.nx, normal: [-1, 0, 0], axis: 'x', at: -h },
  { key: 'pz', plane: PLANES.pz, normal: [0, 0, 1], axis: 'z', at: h },
  { key: 'nz', plane: PLANES.nz, normal: [0, 0, -1], axis: 'z', at: -h },
];

export function insideBlock(x, z, margin = 0) {
  return Math.abs(x) <= h - margin && Math.abs(z) <= h - margin;
}
