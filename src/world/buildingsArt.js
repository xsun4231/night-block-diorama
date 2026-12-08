const SANS = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const HEAVY = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
const SLAB = 'Rockwell, "Courier New", Georgia, serif';
const SCRIPT = '"Segoe Script", "Brush Script MT", cursive';

export const FONT = { SANS, SERIF, HEAVY, SLAB, SCRIPT };

const TAU = Math.PI * 2;
const ITEM_HUES = ['#b5462e', '#d9a441', '#3f6f5a', '#2f4f73', '#efe2c4', '#7a3b52', '#c96f2c', '#4a4038', '#e8c36a'];

function spot(g, x, y, r, rgb, a) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${rgb},${a})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function disc(g, x, y, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

function figure(g, x, base, h, color) {
  disc(g, x, base - h * 0.9, h * 0.1, h * 0.1, color);
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x - h * 0.14, base - h * 0.78, h * 0.28, h * 0.5, h * 0.08);
  g.fill();
  g.fillRect(x - h * 0.11, base - h * 0.32, h * 0.09, h * 0.32);
  g.fillRect(x + h * 0.02, base - h * 0.32, h * 0.09, h * 0.32);
}

function shelves(g, W, H, r, rows, kind, x0, x1, top, bottom) {
  const rowH = (H * (bottom - top)) / rows;
  for (let i = 0; i < rows; i++) {
    const y = H * top + rowH * (i + 1);
    g.fillStyle = 'rgba(70,40,18,0.9)';
    g.fillRect(W * x0, y - 2, W * (x1 - x0), 3);
    let x = W * x0 + 2;
    while (x < W * x1 - 8) {
      const w = kind === 'books' ? r.range(3, 6.5) : kind === 'bottles' ? r.range(5, 8) : r.range(8, 17);
      const h = rowH * (kind === 'books' ? r.range(0.55, 0.85) : r.range(0.4, 0.78));
      g.fillStyle = r.pick(ITEM_HUES);
      if (kind === 'bottles') {
        g.fillRect(x + w * 0.32, y - 2 - h, w * 0.36, h * 0.45);
        g.fillRect(x, y - 2 - h * 0.62, w, h * 0.62);
      } else if (kind === 'round') {
        disc(g, x + w / 2, y - 2 - h * 0.38, w / 2, h * 0.38, g.fillStyle);
      } else {
        g.fillRect(x, y - 2 - h, w, h);
      }
      x += w + (kind === 'books' ? 0.8 : r.range(2, 5));
    }
  }
}

function counter(g, W, H, x0, x1, body, top) {
  g.fillStyle = body;
  g.fillRect(W * x0, H * 0.62, W * (x1 - x0), H * 0.26);
  g.fillStyle = top;
  g.fillRect(W * x0 - 3, H * 0.6, W * (x1 - x0) + 6, H * 0.035);
}

function pendants(g, W, H, n, y, rgb) {
  for (let i = 0; i < n; i++) {
    const x = (W * (i + 0.5)) / n;
    g.fillStyle = 'rgba(40,24,12,0.8)';
    g.fillRect(x - 0.6, 0, 1.2, H * y);
    spot(g, x, H * y, H * 0.17, rgb, 0.95);
    disc(g, x, H * y, H * 0.035, H * 0.03, '#fffbe8');
  }
}

function stools(g, W, H, x0, x1, n, color) {
  for (let i = 0; i < n; i++) {
    const x = W * (x0 + ((x1 - x0) * (i + 0.5)) / n);
    g.fillStyle = color;
    g.fillRect(x - 5, H * 0.74, 10, 3);
    g.fillRect(x - 1, H * 0.74, 2, H * 0.13);
  }
}

function tables(g, W, H, r, n) {
  for (let i = 0; i < n; i++) {
    const x = W * (0.15 + (0.7 * (i + r.range(0.2, 0.8))) / n);
    g.fillStyle = '#3a2416';
    g.fillRect(x - 13, H * 0.72, 26, 3);
    g.fillRect(x - 1.5, H * 0.72, 3, H * 0.15);
    g.fillRect(x - 21, H * 0.7, 3, H * 0.17);
    g.fillRect(x + 18, H * 0.7, 3, H * 0.17);
    g.fillRect(x - 23, H * 0.77, 9, 2.5);
    g.fillRect(x + 14, H * 0.77, 9, 2.5);
  }
}

function washers(g, W, H) {
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 6; i++) {
      const x = W * (0.1 + 0.16 * i);
      const y = H * (0.3 + 0.3 * j);
      g.fillStyle = '#e9e4d6';
      g.fillRect(x - W * 0.07, y - H * 0.14, W * 0.14, H * 0.28);
      disc(g, x, y + H * 0.01, W * 0.048, W * 0.048, '#6c7a80');
      disc(g, x, y + H * 0.01, W * 0.034, W * 0.034, i % 3 === 1 ? '#c7b48a' : '#2c3a44');
      g.fillStyle = '#b5462e';
      g.fillRect(x - W * 0.055, y - H * 0.125, W * 0.03, H * 0.02);
    }
  }
}

function plants(g, W, H, r, n) {
  const greens = ['#3d5a2a', '#4f6b2e', '#2f4a2a', '#6a7a34'];
  const blooms = ['#e8b23c', '#d9603a', '#f0e2c0', '#b8415c', '#e88a5a'];
  for (let i = 0; i < n; i++) {
    const x = W * (0.06 + (0.88 * (i + 0.5)) / n);
    const h = H * r.range(0.22, 0.5);
    const base = H * 0.86;
    g.fillStyle = '#5a3a24';
    g.fillRect(x - 8, base - H * 0.12, 16, H * 0.12);
    for (let k = 0; k < 7; k++) disc(g, x + r.range(-13, 13), base - H * 0.12 - r.range(0.1, 1) * h, r.range(6, 11), r.range(6, 11), r.pick(greens));
    for (let k = 0; k < 6; k++) disc(g, x + r.range(-13, 13), base - H * 0.14 - r.range(0.3, 1) * h, 2.6, 2.6, r.pick(blooms));
  }
}

function wheels(g, W, H) {
  g.lineWidth = 2.2;
  g.strokeStyle = '#2a2622';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(W * (0.14 + 0.18 * i), H * 0.3, H * 0.13, 0, TAU);
    g.stroke();
  }
  const x = W * 0.42;
  const y = H * 0.74;
  for (const dx of [-30, 30]) {
    g.beginPath();
    g.arc(x + dx, y, H * 0.12, 0, TAU);
    g.stroke();
  }
  g.strokeStyle = '#b5462e';
  g.beginPath();
  g.moveTo(x - 30, y);
  g.lineTo(x - 8, y - 26);
  g.lineTo(x + 18, y - 26);
  g.lineTo(x + 30, y);
  g.moveTo(x - 8, y - 26);
  g.lineTo(x + 4, y);
  g.lineTo(x - 30, y);
  g.stroke();
}

function pictures(g, W, H, r, n) {
  for (let i = 0; i < n; i++) {
    const w = W * r.range(0.07, 0.12);
    const h = H * r.range(0.14, 0.26);
    const x = W * (0.08 + (0.84 * (i + 0.5)) / n) - w / 2;
    const y = H * r.range(0.2, 0.34);
    g.fillStyle = '#3a2618';
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = r.pick(['#d7c7a2', '#6f8a8a', '#c98a5a', '#e6d9bd', '#56606e']);
    g.fillRect(x, y, w, h);
    disc(g, x + w * 0.5, y + h * 0.45, w * 0.2, w * 0.2, r.pick(['#2a2622', '#b5462e', '#f0e2c0']));
  }
}

function lanterns(g, W, H, n, y, color) {
  for (let i = 0; i < n; i++) {
    const x = (W * (i + 0.5)) / n;
    spot(g, x, H * y, H * 0.13, '255,120,60', 0.7);
    disc(g, x, H * y, H * 0.045, H * 0.06, color);
  }
}

function noren(g, W, H, color) {
  for (let i = 0; i < 6; i++) {
    g.fillStyle = color;
    g.fillRect(W * (0.03 + i * 0.16), 0, W * 0.145, H * 0.2);
    disc(g, W * (0.1 + i * 0.16), H * 0.1, H * 0.035, H * 0.035, '#f4e6c8');
  }
}

const ROOMS = {
  books: {
    wall: ['#f6dfae', '#cfa468'],
    floor: '#5e4028',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 4, 'books', 0.04, 0.96, 0.12, 0.84);
      figure(g, W * 0.72, H * 0.9, H * 0.44, '#2a1a10');
    },
  },
  cafe: {
    wall: ['#f4dcae', '#c8935a'],
    floor: '#4e3422',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 2, 'bottles', 0.08, 0.6, 0.16, 0.5);
      counter(g, W, H, 0.06, 0.62, '#6a3c22', '#e9c78a');
      tables(g, W, H, r, 1);
      pendants(g, W, H, 4, 0.3, '255,236,190');
      figure(g, W * 0.3, H * 0.62, H * 0.34, '#2a1a10');
      figure(g, W * 0.82, H * 0.9, H * 0.42, '#33221a');
    },
  },
  ramen: {
    wall: ['#f8d59a', '#d18a44'],
    floor: '#4a2c1c',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 1, 'round', 0.1, 0.9, 0.24, 0.48);
      counter(g, W, H, 0.05, 0.95, '#7a4424', '#f0cf96');
      stools(g, W, H, 0.08, 0.92, 7, '#2a1a12');
      noren(g, W, H, '#a02a1c');
      figure(g, W * 0.36, H * 0.62, H * 0.3, '#2a1a10');
      figure(g, W * 0.66, H * 0.9, H * 0.4, '#2e1e16');
      spot(g, W * 0.5, H * 0.5, H * 0.3, '255,246,224', 0.35);
    },
  },
  mart: {
    wall: ['#fff3d0', '#ecd09a'],
    floor: '#8a7a62',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 5, 'boxes', 0.03, 0.74, 0.1, 0.86);
      g.fillStyle = '#d8e2dc';
      g.fillRect(W * 0.77, H * 0.16, W * 0.2, H * 0.7);
      shelves(g, W, H, r, 4, 'bottles', 0.78, 0.96, 0.18, 0.84);
      figure(g, W * 0.6, H * 0.9, H * 0.42, '#2c2420');
    },
  },
  laundry: {
    wall: ['#f3e8cc', '#cdb98f'],
    floor: '#7c705e',
    draw(g, W, H) {
      washers(g, W, H);
      g.fillStyle = '#5a4634';
      g.fillRect(W * 0.2, H * 0.8, W * 0.5, H * 0.025);
      figure(g, W * 0.86, H * 0.9, H * 0.42, '#2c2420');
    },
  },
  bikes: {
    wall: ['#eed6a2', '#b98a54'],
    floor: '#4c4036',
    draw(g, W, H, r) {
      wheels(g, W, H);
      shelves(g, W, H, r, 2, 'boxes', 0.7, 0.96, 0.42, 0.84);
    },
  },
  flowers: {
    wall: ['#f6e3b6', '#cfa96e'],
    floor: '#5a4a38',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 1, 'round', 0.06, 0.94, 0.12, 0.3);
      plants(g, W, H, r, 6);
    },
  },
  dining: {
    wall: ['#f2c686', '#b06e36'],
    floor: '#3e2418',
    draw(g, W, H, r) {
      pictures(g, W, H, r, 4);
      tables(g, W, H, r, 3);
      lanterns(g, W, H, 5, 0.16, '#c8321c');
      figure(g, W * 0.24, H * 0.88, H * 0.36, '#2a1a10');
      figure(g, W * 0.58, H * 0.88, H * 0.36, '#2e1c14');
    },
  },
  cobbler: {
    wall: ['#efd9a8', '#b88e58'],
    floor: '#4a3828',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 3, 'round', 0.05, 0.6, 0.14, 0.6);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) disc(g, W * (0.67 + i * 0.036), H * (0.2 + j * 0.07), 2.2, 3.4, '#8a6a2c');
      counter(g, W, H, 0.3, 0.95, '#5a3a24', '#d9b47a');
      figure(g, W * 0.7, H * 0.62, H * 0.3, '#2a1a10');
    },
  },
  tea: {
    wall: ['#f1deb0', '#b9925a'],
    floor: '#43301f',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 3, 'boxes', 0.05, 0.95, 0.12, 0.58);
      counter(g, W, H, 0.1, 0.9, '#4a3020', '#c9a66c');
      pendants(g, W, H, 3, 0.2, '255,232,180');
    },
  },
  photo: {
    wall: ['#f0e0bc', '#bfa074'],
    floor: '#4a4038',
    draw(g, W, H, r) {
      pictures(g, W, H, r, 6);
      counter(g, W, H, 0.5, 0.95, '#3a3230', '#c9b48a');
      figure(g, W * 0.3, H * 0.9, H * 0.42, '#2a2220');
    },
  },
  bar: {
    wall: ['#e2a258', '#7a3e22'],
    floor: '#2c1a12',
    draw(g, W, H, r) {
      g.fillStyle = 'rgba(255,214,140,0.55)';
      g.fillRect(W * 0.08, H * 0.16, W * 0.84, H * 0.36);
      shelves(g, W, H, r, 3, 'bottles', 0.09, 0.91, 0.16, 0.52);
      counter(g, W, H, 0.04, 0.96, '#3c2014', '#c98c4a');
      stools(g, W, H, 0.08, 0.92, 6, '#1e120c');
      figure(g, W * 0.24, H * 0.9, H * 0.4, '#20120c');
      figure(g, W * 0.52, H * 0.9, H * 0.42, '#24140e');
      figure(g, W * 0.78, H * 0.62, H * 0.3, '#20120c');
    },
  },
  bakery: {
    wall: ['#f8e4b4', '#d2a868'],
    floor: '#5c4630',
    draw(g, W, H, r) {
      shelves(g, W, H, r, 3, 'round', 0.05, 0.95, 0.12, 0.56);
      counter(g, W, H, 0.06, 0.94, '#e2c48e', '#7a5230');
      for (let i = 0; i < 9; i++) disc(g, W * (0.12 + i * 0.095), H * 0.7, 9, 5, r.pick(['#b8742c', '#cf9440', '#a05a24']));
      figure(g, W * 0.76, H * 0.62, H * 0.3, '#2a1a10');
    },
  },
  lobby: {
    wall: ['#efd2a0', '#a87848'],
    floor: '#5a2e24',
    draw(g, W, H, r) {
      pictures(g, W, H, r, 3);
      counter(g, W, H, 0.55, 0.95, '#4a2c1c', '#d9b070');
      g.fillStyle = '#7a2c22';
      g.beginPath();
      g.roundRect(W * 0.08, H * 0.68, W * 0.34, H * 0.18, 8);
      g.fill();
      g.fillRect(W * 0.06, H * 0.6, W * 0.38, H * 0.1);
      spot(g, W * 0.5, H * 0.36, H * 0.26, '255,240,200', 0.8);
      g.fillStyle = '#3a2618';
      g.fillRect(W * 0.495, H * 0.42, W * 0.01, H * 0.44);
      figure(g, W * 0.74, H * 0.62, H * 0.3, '#2a1a10');
      plants(g, W, H, r, 1);
    },
  },
  foyer: {
    wall: ['#f0c488', '#9a4a2c'],
    floor: '#7a1e18',
    draw(g, W, H, r) {
      pictures(g, W, H, r, 5);
      g.fillStyle = '#4a1c14';
      g.fillRect(W * 0.38, H * 0.44, W * 0.24, H * 0.42);
      g.fillStyle = '#fbe6b0';
      g.fillRect(W * 0.41, H * 0.5, W * 0.18, H * 0.16);
      figure(g, W * 0.5, H * 0.67, H * 0.2, '#2a1a10');
      pendants(g, W, H, 5, 0.14, '255,236,190');
      figure(g, W * 0.2, H * 0.9, H * 0.42, '#2a1a10');
      figure(g, W * 0.8, H * 0.9, H * 0.4, '#30201a');
    },
  },
  candy: {
    wall: ['#f8e2b8', '#d6a474'],
    floor: '#6a4a3a',
    draw(g, W, H, r) {
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 9; i++) {
          const x = W * (0.08 + i * 0.105);
          const y = H * (0.2 + j * 0.15);
          g.fillStyle = 'rgba(255,250,235,0.6)';
          g.beginPath();
          g.roundRect(x - 9, y - 11, 18, 22, 5);
          g.fill();
          for (let k = 0; k < 9; k++) disc(g, x + r.range(-6, 6), y + r.range(-7, 8), 2.3, 2.3, r.pick(['#d9423a', '#e8a53c', '#f0d9a0', '#c4567a', '#8a5a2c']));
        }
      }
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? '#c8402e' : '#f4e6c8';
        g.fillRect(W * (0.06 + i * 0.0735), H * 0.62, W * 0.0735, H * 0.26);
      }
    },
  },
};

function paintRoom(g, W, H, kind, r) {
  const room = ROOMS[kind];
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, room.wall[0]);
  grad.addColorStop(1, room.wall[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = room.floor;
  g.fillRect(0, H * 0.86, W, H * 0.14);
  room.draw(g, W, H, r);
  for (let i = 0; i < 3; i++) spot(g, W * (0.2 + 0.3 * i), 0, H * 0.24, '255,246,220', 0.85);
  const vg = g.createLinearGradient(0, 0, W, 0);
  vg.addColorStop(0, 'rgba(40,18,4,0.4)');
  vg.addColorStop(0.1, 'rgba(40,18,4,0)');
  vg.addColorStop(0.9, 'rgba(40,18,4,0)');
  vg.addColorStop(1, 'rgba(40,18,4,0.4)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}

function paintWindow(g, W, H, i, r) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#fff0cc');
  grad.addColorStop(1, '#dba55e');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  if (i === 0) {
    spot(g, W * 0.5, H * 0.18, W * 0.5, '255,255,240', 0.95);
    g.fillStyle = '#5a3a1e';
    g.fillRect(W * 0.08, H * 0.78, W * 0.55, H * 0.22);
  } else if (i === 1) {
    for (const x of [0, 0.74]) {
      g.fillStyle = 'rgba(128,62,30,0.85)';
      g.fillRect(W * x, 0, W * 0.26, H);
      g.fillStyle = 'rgba(70,30,12,0.5)';
      for (let k = 0; k < 4; k++) g.fillRect(W * (x + 0.04 + k * 0.06), 0, 2, H);
    }
  } else if (i === 2) {
    g.fillStyle = 'rgba(96,62,30,0.6)';
    for (let y = 2; y < H; y += 8) g.fillRect(0, y, W, 3.4);
  } else if (i === 3) {
    g.fillStyle = 'rgba(255,236,200,0.55)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(150,96,44,0.28)';
    for (let x = 3; x < W; x += 7) g.fillRect(x, 0, 2, H);
  } else if (i === 4) {
    spot(g, W * 0.28, H * 0.3, W * 0.4, '255,250,230', 0.9);
    for (let k = 0; k < 9; k++) disc(g, W * r.range(0.5, 0.92), H * r.range(0.4, 0.8), 9, 11, r.pick(['#2f3a1e', '#3d4a22', '#26301a']));
    g.fillStyle = '#6a3c22';
    g.fillRect(W * 0.62, H * 0.84, W * 0.2, H * 0.16);
  } else if (i === 5) {
    shelves(g, W, H, r, 4, 'books', 0, 1, 0.04, 0.96);
    g.fillStyle = 'rgba(120,70,30,0.25)';
    g.fillRect(0, 0, W, H);
  } else if (i === 6) {
    g.fillStyle = 'rgba(206,154,92,0.95)';
    g.fillRect(0, 0, W, H * 0.56);
    g.fillStyle = 'rgba(90,50,24,0.9)';
    g.fillRect(0, H * 0.56, W, 3);
    g.fillRect(W * 0.5 - 1, H * 0.56, 2, H * 0.12);
  } else {
    g.fillStyle = 'rgba(128,62,30,0.85)';
    g.fillRect(0, 0, W * 0.22, H);
    figure(g, W * 0.62, H * 1.2, H * 0.95, '#2a1a12');
  }
}

const POSTER_PAL = [['#f2c14e', '#b5341f', '#2a1814'], ['#27485e', '#e8b04a', '#f4e6c0'], ['#3b2242', '#e86a4a', '#f6d8a0'], ['#e9dfc7', '#b84a2e', '#2e2a26'], ['#7a2a1e', '#f0d090', '#2a1410'], ['#1f3b34', '#f0c060', '#f4ecd0'], ['#d9a441', '#3a2a4a', '#f6ecd0'], ['#40342e', '#d8523a', '#f0dcb0']];

function paintPoster(g, W, H, i, r) {
  const pal = POSTER_PAL[i % POSTER_PAL.length];
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(1, pal[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const kind = i % 4;
  if (kind === 0) {
    disc(g, W * 0.5, H * 0.36, W * 0.3, W * 0.3, pal[2]);
    figure(g, W * 0.5, H * 0.8, H * 0.42, pal[0]);
  } else if (kind === 1) {
    disc(g, W * 0.68, H * 0.24, W * 0.16, W * 0.16, pal[2]);
    g.fillStyle = pal[2];
    for (let k = 0; k < 7; k++) g.fillRect(W * (0.04 + k * 0.135), H * (0.74 - r.range(0.1, 0.36)), W * 0.11, H * 0.5);
  } else if (kind === 2) {
    g.fillStyle = pal[2];
    g.beginPath();
    g.moveTo(0, H * 0.74);
    g.lineTo(W * 0.34, H * 0.3);
    g.lineTo(W * 0.56, H * 0.56);
    g.lineTo(W * 0.74, H * 0.4);
    g.lineTo(W, H * 0.74);
    g.fill();
    disc(g, W * 0.24, H * 0.2, W * 0.1, W * 0.1, pal[1]);
  } else {
    g.fillStyle = pal[2];
    g.beginPath();
    g.roundRect(W * 0.2, H * 0.22, W * 0.6, H * 0.42, W * 0.12);
    g.fill();
    disc(g, W * 0.36, H * 0.5, W * 0.07, W * 0.07, pal[0]);
    disc(g, W * 0.64, H * 0.5, W * 0.07, W * 0.07, pal[0]);
    g.fillStyle = pal[1];
    g.fillRect(W * 0.28, H * 0.28, W * 0.44, H * 0.12);
  }
  g.fillStyle = 'rgba(20,12,8,0.82)';
  g.fillRect(0, H * 0.78, W, H * 0.22);
  g.fillStyle = pal[2] === '#2a1814' || pal[2] === '#2e2a26' || pal[2] === '#2a1410' ? '#f4e6c0' : pal[2];
  g.fillRect(W * 0.12, H * 0.82, W * 0.76, H * 0.055);
  g.fillRect(W * 0.24, H * 0.91, W * 0.52, H * 0.025);
  g.strokeStyle = 'rgba(250,240,214,0.9)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, W - 3, H - 3);
}

function paintClock(g, W, H) {
  const c = W / 2;
  disc(g, c, c, c - 2, c - 2, '#2a2420');
  disc(g, c, c, c - 12, c - 12, '#fbeecb');
  g.fillStyle = '#2a2420';
  for (let i = 0; i < 12; i++) {
    g.save();
    g.translate(c, c);
    g.rotate((i * TAU) / 12);
    g.fillRect(-(i % 3 === 0 ? 5 : 2.5), -c + 18, i % 3 === 0 ? 10 : 5, i % 3 === 0 ? 26 : 16);
    g.restore();
  }
  for (const [turn, len, wide] of [[(11 + 42 / 60) / 12, 0.48, 11], [42 / 60, 0.74, 7]]) {
    g.save();
    g.translate(c, c);
    g.rotate(turn * TAU);
    g.fillRect(-wide / 2, -c * len, wide, c * len + 14);
    g.restore();
  }
  disc(g, c, c, 9, 9, '#b5341f');
}

function paintVending(g, W, H, r) {
  g.fillStyle = '#8a2218';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff3d6';
  g.fillRect(W * 0.08, H * 0.05, W * 0.84, H * 0.56);
  for (let j = 0; j < 4; j++) {
    g.fillStyle = '#c9b48a';
    g.fillRect(W * 0.08, H * (0.175 + j * 0.14), W * 0.84, 3);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = r.pick(['#d9423a', '#e8a53c', '#3f6f5a', '#2f4f73', '#f0e2c0', '#7a3b52']);
      g.fillRect(W * (0.12 + i * 0.132), H * (0.075 + j * 0.14), W * 0.085, H * 0.095);
    }
  }
  g.fillStyle = '#f6dc9a';
  g.fillRect(W * 0.08, H * 0.65, W * 0.5, H * 0.07);
  g.fillStyle = '#2a1410';
  g.fillRect(W * 0.66, H * 0.65, W * 0.26, H * 0.12);
  g.fillRect(W * 0.14, H * 0.82, W * 0.72, H * 0.11);
}

function paintMural(g, W, H, r) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1d3d4c');
  grad.addColorStop(1, '#2f6a70');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) disc(g, W * r.next(), H * r.range(0.02, 0.62), r.range(1.2, 3), r.range(1.2, 3), '#f6e9c4');
  disc(g, W * 0.32, H * 0.38, H * 0.27, H * 0.27, '#f3e2b0');
  disc(g, W * 0.39, H * 0.33, H * 0.22, H * 0.22, '#1f4352');
  g.lineWidth = 7;
  for (let j = 0; j < 4; j++) {
    g.strokeStyle = j % 2 ? '#e8d6a6' : '#3f8a8c';
    g.beginPath();
    for (let x = -10; x <= W + 10; x += 10) {
      const y = H * (0.74 + j * 0.075) + Math.sin(x * 0.045 + j * 1.7) * 7;
      if (x === -10) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = '#f4e9cc';
  g.beginPath();
  g.moveTo(W * 0.62, H * 0.7);
  g.lineTo(W * 0.8, H * 0.7);
  g.lineTo(W * 0.75, H * 0.78);
  g.lineTo(W * 0.66, H * 0.78);
  g.fill();
  g.beginPath();
  g.moveTo(W * 0.71, H * 0.69);
  g.lineTo(W * 0.71, H * 0.5);
  g.lineTo(W * 0.79, H * 0.67);
  g.fill();
}

function paintPool(g, W, H, half) {
  g.fillStyle = '#000000';
  g.fillRect(0, 0, W, H);
  const cy = half ? 0 : H / 2;
  const grad = g.createRadialGradient(W / 2, cy, 0, W / 2, cy, half ? H * 0.98 : H * 0.49);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, '#8c8c8c');
  grad.addColorStop(0.7, '#2a2a2a');
  grad.addColorStop(1, '#000000');
  g.save();
  if (half) {
    g.translate(W / 2, 0);
    g.scale(0.5, 1);
    g.translate(-W / 2, 0);
    g.fillStyle = grad;
    g.fillRect(-W, 0, W * 3, H);
  } else {
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }
  g.restore();
}

export function createAtlas(ctx, size = 2048) {
  const jobs = [];
  const labels = new Map();
  const probe = document.createElement('canvas').getContext('2d');
  let cx = 4;
  let cy = 4;
  let row = 0;
  let full = false;

  function add(w, h, draw) {
    const tw = Math.ceil(w);
    const th = Math.ceil(h);
    if (cx + tw + 4 > size) {
      cx = 4;
      cy += row + 6;
      row = 0;
    }
    const x = cx;
    const y = cy;
    cx += tw + 6;
    row = Math.max(row, th);
    if (y + th + 4 > size && !full) {
      full = true;
      console.warn('buildings: the sign atlas is full');
    }
    jobs.push({ x, y, w: tw, h: th, draw });
    const e = 0.5 / size;
    return { u0: x / size + e, u1: (x + tw) / size - e, v0: 1 - (y + th) / size + e, v1: 1 - y / size - e, aspect: tw / th, cap: 0.5 };
  }

  function label(text, o = {}) {
    const key = JSON.stringify([text, o]);
    if (labels.has(key)) return labels.get(key);
    const lines = String(text).split('\n');
    const px = o.px || 64;
    const fontPx = Math.round(px * (o.scale || 0.7));
    const font = `${o.italic ? 'italic ' : ''}${o.weight || 700} ${fontPx}px ${o.font || SANS}`;
    const spacing = `${o.spacing || 0}px`;
    probe.font = font;
    probe.letterSpacing = spacing;
    const pad = o.pad === undefined ? px * 0.32 : o.pad;
    let wide = 0;
    for (const line of lines) wide = Math.max(wide, probe.measureText(line).width);
    const w = o.width || wide + pad * 2;
    const r = add(w, px * lines.length, (g, W, H) => {
      if (o.bg) {
        g.fillStyle = o.bg;
        g.fillRect(0, 0, W, H);
      }
      if (o.border) {
        const lw = Math.max(2, px * 0.07);
        g.strokeStyle = o.border;
        g.lineWidth = lw;
        g.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
      }
      g.font = font;
      g.letterSpacing = spacing;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      lines.forEach((line, i) => {
        const base = px * (i + 0.5) + fontPx * 0.36;
        if (o.halo) {
          g.shadowColor = o.halo;
          g.shadowBlur = px * 0.16;
          g.fillStyle = o.halo;
          g.fillText(line, W / 2, base);
          g.fillText(line, W / 2, base);
          g.shadowBlur = 0;
          g.shadowColor = 'rgba(0,0,0,0)';
        }
        g.fillStyle = (o.colors && o.colors[i]) || o.color || '#ffffff';
        g.fillText(line, W / 2, base);
      });
    });
    r.cap = (fontPx * 0.72) / (px * lines.length);
    labels.set(key, r);
    return r;
  }

  function texture() {
    return ctx.text.canvasTexture(size, size, (g) => {
      for (const j of jobs) {
        g.save();
        g.translate(j.x, j.y);
        g.beginPath();
        g.rect(0, 0, j.w, j.h);
        g.clip();
        j.draw(g, j.w, j.h);
        g.restore();
      }
    });
  }

  return { add, label, texture };
}

export function createArt(atlas, rng) {
  const rooms = {};
  for (const kind of Object.keys(ROOMS)) rooms[kind] = atlas.add(288, 180, (g, W, H) => paintRoom(g, W, H, kind, rng.fork(`room-${kind}`)));
  const posters = [];
  for (let i = 0; i < 8; i++) posters.push(atlas.add(128, 192, (g, W, H) => paintPoster(g, W, H, i, rng.fork(`poster-${i}`))));
  const clock = atlas.add(224, 224, paintClock);
  const vending = atlas.add(112, 200, (g, W, H) => paintVending(g, W, H, rng.fork('vending')));
  const mural = atlas.add(448, 280, (g, W, H) => paintMural(g, W, H, rng.fork('mural')));
  const windows = [];
  for (let i = 0; i < 8; i++) windows.push(atlas.add(96, 128, (g, W, H) => paintWindow(g, W, H, i, rng.fork(`window-${i}`))));
  const pool = atlas.add(128, 128, (g, W, H) => paintPool(g, W, H, false));
  const spill = atlas.add(128, 128, (g, W, H) => paintPool(g, W, H, true));
  const white = atlas.add(16, 16, (g, W, H) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
  });
  return { rooms, posters, clock, vending, mural, windows, pool, spill, white, label: atlas.label };
}
