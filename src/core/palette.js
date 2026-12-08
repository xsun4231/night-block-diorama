import { Color } from 'three';
import { KELVIN } from '../config.js';

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function blackbody(k) {
  const t = Math.max(1000, Math.min(40000, k)) / 100;
  let r;
  let g;
  let b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const clamp = (v) => Math.max(0, Math.min(255, v)) / 255;
  return [srgbToLinear(clamp(r)), srgbToLinear(clamp(g)), srgbToLinear(clamp(b))];
}

const balance = blackbody(KELVIN.balance);

export function kelvin(k, intensity = 1, out = new Color()) {
  const c = blackbody(k);
  let r = c[0] / balance[0];
  let g = c[1] / balance[1];
  let b = c[2] / balance[2];
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const s = intensity / Math.max(luma, 1e-6);
  r *= s;
  g *= s;
  b *= s;
  return out.setRGB(r, g, b);
}

export function lin(hex, scale = 1) {
  return new Color(hex).multiplyScalar(scale);
}

export const TONE = {
  sodium: kelvin(KELVIN.sodium),
  shop: kelvin(KELVIN.shop),
  tungsten: kelvin(KELVIN.tungsten),
  neutral: kelvin(KELVIN.neutral),
  fluoro: kelvin(KELVIN.fluoro),
  night: new Color().setRGB(0.012, 0.018, 0.034),
  asphalt: lin(0x2c2d30),
  concrete: lin(0x8d8f8c),
  tile: lin(0xd9dee0),
  steel: lin(0x9aa3ab),
  signalRed: new Color().setRGB(1.0, 0.07, 0.03),
  signalAmber: new Color().setRGB(1.0, 0.48, 0.03),
  signalGreen: new Color().setRGB(0.05, 1.0, 0.52),
  walkWhite: new Color().setRGB(0.75, 0.95, 1.0),
  dontRed: new Color().setRGB(1.0, 0.16, 0.05),
};
