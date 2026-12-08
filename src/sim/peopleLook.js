import { Color } from 'three';

export const LOOK_STRIDE = 16;
export const LOOK_BITS = 13;
export const LOOK_COUNT = 1 << LOOK_BITS;
export const FLAG = { backpack: 1, bag: 2, hat: 4, scarf: 8, skirt: 16, shortSleeves: 32 };
export const FIELD = { skin: 0, top: 1, bottom: 2, legs: 3, shoe: 4, hair: 5, accA: 6, accB: 7, tall: 8, wide: 9, hem: 10, flags: 11, hairLen: 12, swing: 13, stance: 14, look: 15 };

const TOPS = [
  [0x33363b, 3], [0x1f2023, 2.6], [0x27344d, 3], [0x47617f, 2], [0x5c6140, 2], [0xb0844f, 2.2], [0xd6cbb4, 2.2], [0x9da2a6, 2],
  [0xa2412f, 1.6], [0xc6962f, 1.3], [0x2c5540, 1.2], [0x6b2b37, 1.3], [0x2c6b70, 1.1], [0xc48b90, 0.9], [0x7da3c0, 0.9], [0xdedcd4, 1.2],
  [0x5f5280, 0.7], [0xcf6a2c, 0.7], [0xb5332e, 0.8], [0x8c7355, 1.1], [0x566270, 1.6],
];
const SUITS = [[0x23262c, 3], [0x222b3f, 3], [0x3a3d44, 2], [0x4a4037, 1], [0x5a5f66, 1]];
const BOTTOMS = [
  [0x1e1f22, 3], [0x34373c, 3], [0x2a3a57, 4], [0x4d6788, 2], [0x7d94ad, 1], [0x8d8062, 1.5], [0x4a372a, 1], [0x494e36, 1], [0x6a6e74, 1.5], [0xc4bdae, 0.6], [0x222b3f, 2],
];
const SKIRTS = [[0x1f2023, 2.5], [0x34373c, 2], [0x6b2b37, 1.4], [0xa97f52, 1.2], [0x4d6788, 1.3], [0x2c5540, 1], [0xcfc6b2, 1], [0xa63a34, 1], [0x222b3f, 1.5], [0xc6962f, 0.6]];
const SKINS = [[0xf0c8a4, 2], [0xe6b48e, 3], [0xd39f78, 3], [0xb97f58, 2], [0x9a6444, 1.5], [0x73472f, 1.2], [0x52321f, 0.8]];
const HAIRS = [[0x151210, 4], [0x2a1d15, 4], [0x47301f, 3], [0x6a3b22, 1], [0xa98a55, 1.2], [0xcab27a, 0.5], [0x8c8c89, 1], [0xcdcdc8, 0.6], [0x7c3a2a, 0.4], [0x3f6f8f, 0.12], [0xa04a7a, 0.12]];
const SHOES = [[0x18181a, 4], [0x38281d, 2], [0xd2d1cc, 2], [0x54575b, 1.5], [0x8a2f2b, 0.5], [0x1f2f4a, 0.8], [0x9a7450, 0.8]];
const CARRY = [[0x202226, 3], [0x712c28, 1], [0x2c4666, 1.2], [0x566638, 1], [0xb5822f, 0.8], [0x8e623c, 1.5], [0x6a6e74, 1], [0x2e6a66, 0.7], [0xc45a2a, 0.5]];
const WRAPS = [[0xc6962f, 1], [0xa93a32, 1.5], [0xd9d0bc, 1.5], [0x2c6b70, 1], [0x77797c, 1.5], [0x1f2023, 1.5], [0x5f5280, 0.7], [0x3d5a3a, 0.8], [0xd9844a, 0.6], [0x7f9fbe, 0.7]];
const TIGHTS = [[0x1b1b1e, 4.5], [0x3a3c42, 2], [0x54464a, 0.8]];

const scratch = new Color();
const hsl = { h: 0, s: 0, l: 0 };

function pack(color) {
  const r = Math.round(Math.sqrt(Math.max(0, Math.min(1, color.r))) * 255);
  const g = Math.round(Math.sqrt(Math.max(0, Math.min(1, color.g))) * 255);
  const b = Math.round(Math.sqrt(Math.max(0, Math.min(1, color.b))) * 255);
  return r + g * 256 + b * 65536;
}

function choose(rng, table) {
  let total = 0;
  for (let i = 0; i < table.length; i++) total += table[i][1];
  let r = rng.next() * total;
  for (let i = 0; i < table.length; i++) {
    r -= table[i][1];
    if (r <= 0) return table[i][0];
  }
  return table[table.length - 1][0];
}

function shade(rng, hex, spread, gain = 1) {
  scratch.setHex(hex);
  scratch.getHSL(hsl);
  const l = Math.max(0.03, Math.min(0.92, hsl.l * (1 + rng.range(-spread, spread))));
  const s = Math.max(0, Math.min(1, hsl.s * (1 + rng.range(-spread, spread) * 0.6)));
  const h = (hsl.h + rng.range(-0.012, 0.012) + 1) % 1;
  scratch.setHSL(h, s, l);
  scratch.multiplyScalar(gain);
  return pack(scratch);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function buildLooks(rng) {
  const out = new Float32Array(LOOK_COUNT * LOOK_STRIDE);
  for (let i = 0; i < LOOK_COUNT; i++) {
    const o = i * LOOK_STRIDE;
    const kind = rng.weighted(['jacket', 'coat', 'sweater', 'skirt', 'dress', 'suit'], [34, 22, 16, 13, 6, 9]);
    const feminine = kind === 'skirt' || kind === 'dress' ? 0.9 : kind === 'suit' ? 0.25 : 0.42;
    const woman = rng.chance(feminine);
    let flags = 0;
    let top = shade(rng, choose(rng, TOPS), 0.12);
    let bottom = shade(rng, choose(rng, BOTTOMS), 0.1);
    let legs = bottom;
    let hem = rng.range(0.1, 0.2);
    const skinHex = choose(rng, SKINS);
    const skin = shade(rng, skinHex, 0.05, 0.86);
    if (kind === 'coat') {
      hem = rng.range(0.45, 0.92);
    } else if (kind === 'sweater') {
      hem = rng.range(0.07, 0.14);
      if (rng.chance(0.3)) flags |= FLAG.shortSleeves;
    } else if (kind === 'skirt') {
      flags |= FLAG.skirt;
      bottom = shade(rng, choose(rng, SKIRTS), 0.1);
      hem = rng.range(0.5, 0.95);
      legs = rng.chance(0.4) ? skin : shade(rng, choose(rng, TIGHTS), 0.08);
      if (rng.chance(0.15)) flags |= FLAG.shortSleeves;
    } else if (kind === 'dress') {
      hem = rng.range(0.6, 0.98);
      legs = rng.chance(0.45) ? skin : shade(rng, choose(rng, TIGHTS), 0.08);
      if (rng.chance(0.25)) flags |= FLAG.shortSleeves;
    } else if (kind === 'suit') {
      const cloth = choose(rng, SUITS);
      top = shade(rng, cloth, 0.06);
      bottom = shade(rng, cloth, 0.06);
      legs = bottom;
      hem = rng.range(0.16, 0.24);
    }
    const hairHex = choose(rng, HAIRS);
    const hair = shade(rng, hairHex, 0.1);
    const lengths = woman ? [0.15, 0.5, 0.95] : [0.05, 0.3, 0.7];
    const hairLen = clamp(rng.weighted(lengths, woman ? [2, 4, 4] : [7, 2, 0.6]) + rng.range(-0.05, 0.05), 0, 1);
    const cold = kind === 'coat' || kind === 'jacket';
    if (rng.chance(cold ? 0.16 : 0.08)) flags |= FLAG.hat;
    if (rng.chance(kind === 'coat' ? 0.4 : kind === 'jacket' ? 0.16 : 0.06) && !(flags & FLAG.shortSleeves)) flags |= FLAG.scarf;
    if (rng.chance(kind === 'suit' ? 0.08 : 0.2)) flags |= FLAG.backpack;
    if (rng.chance(kind === 'suit' ? 0.5 : woman ? 0.3 : 0.14)) flags |= FLAG.bag;
    const tall = clamp((woman ? 0.965 : 1.03) + rng.gauss() * 0.035, 0.88, 1.12);
    const wide = clamp((woman ? 0.95 : 1.02) + rng.gauss() * 0.055, 0.86, 1.17);
    out[o + FIELD.skin] = skin;
    out[o + FIELD.top] = top;
    out[o + FIELD.bottom] = bottom;
    out[o + FIELD.legs] = legs;
    out[o + FIELD.shoe] = shade(rng, choose(rng, SHOES), 0.08);
    out[o + FIELD.hair] = hair;
    out[o + FIELD.accA] = shade(rng, choose(rng, CARRY), 0.1);
    out[o + FIELD.accB] = shade(rng, choose(rng, WRAPS), 0.1);
    out[o + FIELD.tall] = tall;
    out[o + FIELD.wide] = wide;
    out[o + FIELD.hem] = hem;
    out[o + FIELD.flags] = flags;
    out[o + FIELD.hairLen] = hairLen;
    out[o + FIELD.swing] = rng.range(0.75, 1.25);
    out[o + FIELD.stance] = rng.range(-0.045, 0.045);
    out[o + FIELD.look] = rng.range(-0.45, 0.45);
  }
  return out;
}

export function lookIndex(seed) {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) & (LOOK_COUNT - 1);
}
