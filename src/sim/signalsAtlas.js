export const ATLAS = { grid: 4, cell: 128, stand: 10, walk: 11, blank: 12 };

export const BLADES = {
  width: 512,
  height: 256,
  aspect: 4,
  names: { ew: 'KILN ST', ns: 'ALDER AVE' },
  rows: { ew: [0.5, 1], ns: [0, 0.5] },
};

const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd'];
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

function stroke(g, pts, width) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}

function digit(g, x, y, s, n) {
  const m = s * 0.15;
  const th = s * 0.16;
  const x0 = x + m + th / 2;
  const x1 = x + s - m - th / 2;
  const y0 = y + m + th / 2;
  const y1 = y + s / 2;
  const y2 = y + s - m - th / 2;
  const k = th * 0.7;
  const lines = {
    a: [x0 + k, y0, x1 - k, y0],
    b: [x1, y0 + k, x1, y1 - k],
    c: [x1, y1 + k, x1, y2 - k],
    d: [x0 + k, y2, x1 - k, y2],
    e: [x0, y1 + k, x0, y2 - k],
    f: [x0, y0 + k, x0, y1 - k],
    g: [x0 + k, y1, x1 - k, y1],
  };
  for (const key of SEGMENTS[n]) stroke(g, lines[key], th);
}

function figure(g, x, y, s, head, limbs) {
  g.beginPath();
  g.arc(x + head[0] * s, y + head[1] * s, head[2] * s, 0, Math.PI * 2);
  g.fill();
  for (const [width, ...pts] of limbs) stroke(g, pts.map((v, i) => (i % 2 === 0 ? x : y) + v * s), width * s);
}

const STAND = {
  head: [0.5, 0.17, 0.095],
  limbs: [
    [0.2, 0.5, 0.36, 0.5, 0.56],
    [0.095, 0.445, 0.6, 0.445, 0.88],
    [0.095, 0.555, 0.6, 0.555, 0.88],
    [0.075, 0.33, 0.34, 0.33, 0.6],
    [0.075, 0.67, 0.34, 0.67, 0.6],
  ],
};

const WALK = {
  head: [0.55, 0.16, 0.095],
  limbs: [
    [0.18, 0.53, 0.35, 0.49, 0.55],
    [0.095, 0.5, 0.58, 0.6, 0.72, 0.66, 0.89],
    [0.095, 0.47, 0.58, 0.4, 0.74, 0.27, 0.87],
    [0.07, 0.57, 0.33, 0.7, 0.47, 0.78, 0.43],
    [0.07, 0.47, 0.33, 0.35, 0.47, 0.29, 0.57],
  ],
};

export function drawSignalAtlas(g, w) {
  const n = ATLAS.grid;
  const s = w / n;
  const origin = (i) => [(i % n) * s, (n - 1 - Math.floor(i / n)) * s];
  g.fillStyle = '#000000';
  g.fillRect(0, 0, w, w);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let d = 0; d < 10; d++) {
    const [x, y] = origin(d);
    digit(g, x, y, s, d);
  }
  const [sx, sy] = origin(ATLAS.stand);
  figure(g, sx, sy, s, STAND.head, STAND.limbs);
  const [wx, wy] = origin(ATLAS.walk);
  figure(g, wx, wy, s, WALK.head, WALK.limbs);
}

export function drawBladeAtlas(g, w, h) {
  const rowH = h / 2;
  g.fillStyle = '#0b2117';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [BLADES.names.ew, BLADES.names.ns].forEach((name, i) => {
    const y = i * rowH;
    g.strokeStyle = '#cfd6cf';
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(9, y + 9, w - 18, rowH - 18, 14);
    g.stroke();
    let size = rowH * 0.56;
    g.font = `700 ${Math.round(size)}px ${FONT}`;
    const fit = (w - 70) / g.measureText(name).width;
    if (fit < 1) {
      size *= fit;
      g.font = `700 ${Math.round(size)}px ${FONT}`;
    }
    g.fillStyle = '#ffffff';
    g.fillText(name, w / 2, y + rowH / 2 + size * 0.05);
  });
}
