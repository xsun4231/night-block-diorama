import { Color } from 'three';
import { ESC } from '../config.js';

export const STEP_HALF = 0.396;

export function stepGeometry(Builder) {
  const b = new Builder();
  const y = ESC.tread;
  const hw = STEP_HALF;
  const half = ESC.pitch / 2;
  const metal = 0.55;
  const rough = 0.48;
  const tread = new Color(0x4d5157);
  const yellow = new Color(0xf0bd16);
  const riser = new Color(0x3f444a);
  const body = new Color(0x24272b);
  const pt = (x, py, z, m = metal, r = rough) => [x, py, z, m, r];
  const quad = (p0, p1, p2, p3, color, hint) => {
    b.tri(p0, p1, p2, color, hint);
    b.tri(p0, p2, p3, color, hint);
  };
  const top = (a0, a1, c0, c1, color, m, r) => quad(pt(a0, y, c0, m, r), pt(a1, y, c0, m, r), pt(a1, y, c1, m, r), pt(a0, y, c1, m, r), color, [0, 1, 0]);
  const back = 0.035;
  const edge = 0.04;
  top(-half, -half + back, -hw, hw, yellow, 0.05, 0.6);
  top(-half + back, half, -hw, -hw + edge, yellow, 0.05, 0.6);
  top(-half + back, half, hw - edge, hw, yellow, 0.05, 0.6);
  top(-half + back, half, -hw + edge, hw - edge, tread);

  const radius = ESC.pitch;
  const seg = 5;
  const reach = (38 * Math.PI) / 180;
  const arc = (i) => {
    const f = (reach * i) / seg;
    return [-half + radius * Math.cos(f), y - radius * Math.sin(f), f];
  };
  for (let i = 0; i < seg; i++) {
    const p = arc(i);
    const q = arc(i + 1);
    const fm = (p[2] + q[2]) / 2;
    quad(pt(p[0], p[1], -hw), pt(q[0], q[1], -hw), pt(q[0], q[1], hw), pt(p[0], p[1], hw), riser, [Math.cos(fm), -Math.sin(fm), 0]);
  }
  const low = arc(seg);
  const heel = y - 0.03;
  quad(pt(low[0], low[1], -hw), pt(-half, heel, -hw), pt(-half, heel, hw), pt(low[0], low[1], hw), body, [-0.5, -0.8, 0]);
  quad(pt(-half, y, -hw), pt(-half, heel, -hw), pt(-half, heel, hw), pt(-half, y, hw), body, [-1, 0, 0]);
  for (const s of [-1, 1]) {
    const c = s * hw;
    const o = pt(-half, y, c);
    for (let i = 0; i < seg; i++) {
      const p = arc(i);
      const q = arc(i + 1);
      b.tri(o, pt(p[0], p[1], c), pt(q[0], q[1], c), body, [0, 0, s]);
    }
    b.tri(o, pt(low[0], low[1], c), pt(-half, heel, c), body, [0, 0, s]);
  }
  return b.build();
}

export function signTexture(text) {
  return text.canvasTexture(128, 64, (g) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#12ff7c';
    g.beginPath();
    g.moveTo(32, 8);
    g.lineTo(54, 32);
    g.lineTo(40, 32);
    g.lineTo(40, 56);
    g.lineTo(24, 56);
    g.lineTo(24, 32);
    g.lineTo(10, 32);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff2412';
    g.beginPath();
    g.arc(96, 32, 25, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(78, 27, 36, 10);
  });
}
