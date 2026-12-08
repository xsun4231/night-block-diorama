import { Color } from 'three';

const TAU = Math.PI * 2;

export function rgb(r, g, b) {
  return new Color().setRGB(r, g, b);
}

export function ringXZ(cx, cz, r, n, turn = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

export const FINISH = {
  stone: rgb(0.125, 0.118, 0.105),
  stoneLight: rgb(0.17, 0.16, 0.14),
  stoneDark: rgb(0.07, 0.068, 0.064),
  coping: rgb(0.092, 0.086, 0.076),
  soil: rgb(0.03, 0.021, 0.014),
  mulch: rgb(0.045, 0.027, 0.015),
  iron: rgb(0.022, 0.028, 0.026),
  ironLight: rgb(0.06, 0.07, 0.062),
  bronze: rgb(0.16, 0.095, 0.04),
  brass: rgb(0.3, 0.2, 0.06),
  wood: rgb(0.2, 0.11, 0.05),
  dark: rgb(0.012, 0.011, 0.01),
  darkWarm: rgb(0.05, 0.03, 0.013),
  cupWarm: rgb(0.16, 0.09, 0.03),
  basin: rgb(0.012, 0.02, 0.022),
};

export function benchPrefab(geo) {
  const wood = new geo.Builder();
  const iron = new geo.Builder();
  for (const x of [-0.74, 0.74]) {
    iron.box(x, 0.225, 0.19, 0.045, 0.45, 0.05, { color: FINISH.iron });
    iron.box(x, 0.43, -0.215, 0.045, 0.86, 0.05, { color: FINISH.iron, rx: -0.07 });
    iron.box(x, 0.4, -0.01, 0.04, 0.04, 0.42, { color: FINISH.iron });
    iron.box(x, 0.635, 0.0, 0.055, 0.035, 0.47, { color: FINISH.ironLight });
    iron.box(x, 0.535, 0.2, 0.04, 0.19, 0.04, { color: FINISH.iron });
    iron.box(x, 0.02, -0.01, 0.07, 0.04, 0.5, { color: FINISH.iron });
  }
  const seat = [-0.135, -0.03, 0.075, 0.18];
  const shade = [0.92, 1.08, 0.98, 1.12, 0.9, 1.04, 0.96];
  seat.forEach((z, i) => {
    wood.box(0, 0.437, z, 1.6, 0.032, 0.088, { color: FINISH.wood.clone().multiplyScalar(shade[i]) });
  });
  [0.58, 0.7, 0.82].forEach((y, i) => {
    wood.box(0, y, -0.222 - (y - 0.58) * 0.075, 1.6, 0.088, 0.028, { color: FINISH.wood.clone().multiplyScalar(shade[i + 4]), rx: -0.075 });
  });
  return { wood: wood.build(), iron: iron.build() };
}

export function binPrefab(geo) {
  const iron = new geo.Builder();
  const green = rgb(0.016, 0.04, 0.026);
  iron.cyl(0, 0.37, 0, 0.16, 0.7, { color: green, seg: 14 });
  iron.cyl(0, 0.745, 0, 0.176, 0.05, { color: FINISH.ironLight, seg: 14 });
  iron.cyl(0, 0.774, 0, 0.13, 0.012, { color: FINISH.dark, seg: 14 });
  iron.cyl(0, 0.5, 0, 0.165, 0.035, { color: FINISH.brass, seg: 14 });
  iron.cyl(0, 0.035, 0, 0.13, 0.07, { color: FINISH.iron, seg: 10 });
  return iron.build();
}

export function lampPrefab(geo, glowColor, head) {
  const iron = new geo.Builder();
  const dark = new geo.Builder();
  const glow = new geo.Builder();
  const split = head - 0.8;
  iron.cyl(0, 0.03, 0, 0.125, 0.06, { color: FINISH.ironLight, seg: 10 });
  iron.cyl(0, 0.24, 0, 0.092, 0.4, { color: FINISH.iron, seg: 10 });
  iron.cyl(0, 0.5, 0, 0.092, 0.12, { color: FINISH.iron, seg: 10, r2: 0.046 });
  iron.cyl(0, (0.56 + split) / 2, 0, 0.042, split - 0.56, { color: FINISH.iron, seg: 8, r2: 0.036 });
  iron.cyl(0, 1.1, 0, 0.058, 0.04, { color: FINISH.ironLight, seg: 8 });
  dark.cyl(0, (split + head - 0.26) / 2, 0, 0.036, head - 0.26 - split, { color: FINISH.darkWarm, seg: 8, r2: 0.03 });
  dark.cyl(0, head - 0.24, 0, 0.062, 0.04, { color: FINISH.darkWarm, seg: 8 });
  dark.cyl(0, head - 0.175, 0, 0.045, 0.09, { color: FINISH.cupWarm, seg: 10, r2: 0.118 });
  dark.cyl(0, head + 0.175, 0, 0.085, 0.03, { color: FINISH.dark, seg: 10, r2: 0.05 });
  dark.cyl(0, head + 0.24, 0, 0.024, 0.1, { color: FINISH.dark, seg: 6, r2: 0 });
  glow.sphere(0, head, 0, 0.165, { color: glowColor, seg: 14 });
  return { iron: iron.build(), dark: dark.build(), glow: glow.build() };
}

export function gateLampPrefab(geo, glowColor) {
  const dark = new geo.Builder();
  const glow = new geo.Builder();
  dark.box(0, 0.015, 0, 0.17, 0.03, 0.17, { color: FINISH.dark });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dark.box(sx * 0.062, 0.12, sz * 0.062, 0.018, 0.18, 0.018, { color: FINISH.dark });
  dark.cyl(0, 0.25, 0, 0.14, 0.08, { color: FINISH.dark, seg: 4, r2: 0, ry: Math.PI / 4 });
  glow.box(0, 0.12, 0, 0.105, 0.17, 0.105, { color: glowColor });
  return { dark: dark.build(), glow: glow.build() };
}

export function fountainPrefab(geo, glowColor, floor, head) {
  const stone = new geo.Builder();
  const bronze = new geo.Builder();
  const dark = new geo.Builder();
  const glow = new geo.Builder();
  const rim = floor + 0.42;
  stone.prism(ringXZ(0, 0, 0.76, 40), floor, rim - 0.05, { color: FINISH.stone, holes: [ringXZ(0, 0, 0.64, 40)] });
  stone.prism(ringXZ(0, 0, 0.79, 40), rim - 0.05, rim, { color: FINISH.coping, sideColor: FINISH.stone, holes: [ringXZ(0, 0, 0.61, 40)], bottom: true });
  stone.flat(ringXZ(0, 0, 0.64, 24), floor + 0.12, { color: FINISH.basin });
  bronze.cyl(0, floor + 0.2, 0, 0.2, 0.16, { color: FINISH.bronze, seg: 12, r2: 0.12 });
  bronze.cyl(0, floor + 0.67, 0, 0.1, 0.78, { color: FINISH.bronze, seg: 10, r2: 0.07 });
  bronze.cyl(0, floor + 1.13, 0, 0.08, 0.16, { color: FINISH.bronze, seg: 16, r2: 0.36 });
  bronze.cyl(0, floor + 1.225, 0, 0.36, 0.03, { color: FINISH.brass, seg: 16 });
  const bowl = floor + 1.24;
  dark.cyl(0, (bowl + head - 0.2) / 2, 0, 0.03, head - 0.2 - bowl, { color: FINISH.darkWarm, seg: 6, r2: 0.024 });
  dark.cyl(0, head - 0.17, 0, 0.04, 0.07, { color: FINISH.cupWarm, seg: 10, r2: 0.1 });
  dark.cyl(0, head + 0.16, 0, 0.075, 0.028, { color: FINISH.dark, seg: 10, r2: 0.045 });
  dark.cyl(0, head + 0.22, 0, 0.02, 0.09, { color: FINISH.dark, seg: 6, r2: 0 });
  glow.sphere(0, head, 0, 0.15, { color: glowColor, seg: 14 });
  return { stone: stone.build(), bronze: bronze.build(), dark: dark.build(), glow: glow.build(), water: [[0.64, floor + 0.34], [0.335, bowl + 0.004]] };
}

export function fence(b, x0, z0, x1, z1, y, skipEnd) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const n = Math.max(1, Math.round(len / 1.15));
  for (let i = 0; i <= n; i++) {
    if (skipEnd && i === n) continue;
    const f = i / n;
    const x = x0 + (x1 - x0) * f;
    const z = z0 + (z1 - z0) * f;
    b.box(x, y + 0.25, z, 0.05, 0.5, 0.05, { color: FINISH.iron });
    b.sphere(x, y + 0.535, z, 0.042, { color: FINISH.ironLight, seg: 6 });
  }
  for (const h of [0.16, 0.44]) {
    b.box((x0 + x1) / 2, y + h, (z0 + z1) / 2, alongX ? len : 0.03, 0.034, alongX ? 0.03 : len, { color: FINISH.iron });
  }
  const bars = Math.max(1, Math.round(len / 0.23));
  for (let i = 1; i < bars; i++) {
    const f = i / bars;
    b.box(x0 + (x1 - x0) * f, y + 0.3, z0 + (z1 - z0) * f, 0.02, 0.28, 0.02, { color: FINISH.iron });
  }
}
