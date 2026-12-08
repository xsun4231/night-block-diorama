import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

const cache = new Map();
const FONT = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';

function finish(canvas) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.userData.aspect = canvas.width / canvas.height;
  return t;
}

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return finish(canvas);
}

export function textTexture(text, o = {}) {
  const key = JSON.stringify([text, o]);
  if (cache.has(key)) return cache.get(key);
  const h = o.height || 128;
  const font = `${o.weight || 700} ${Math.round(h * (o.scale || 0.68))}px ${o.font || FONT}`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const pad = o.pad === undefined ? h * 0.22 : o.pad;
  const w = Math.max(4, Math.ceil(o.width || probe.measureText(text).width + pad * 2));
  const tex = canvasTexture(w, h, (g) => {
    if (o.bg) {
      g.fillStyle = o.bg;
      if (o.radius) {
        g.beginPath();
        g.roundRect(0, 0, w, h, o.radius);
        g.fill();
      } else {
        g.fillRect(0, 0, w, h);
      }
    }
    g.font = font;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    g.fillStyle = o.color || '#ffffff';
    const x = o.align === 'left' ? pad : o.align === 'right' ? w - pad : w / 2;
    g.fillText(text, x, h / 2 + h * 0.045);
  });
  cache.set(key, tex);
  return tex;
}
