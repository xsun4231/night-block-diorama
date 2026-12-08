import { Mesh } from 'three';
import { bankY, walkY } from '../config.js';
import { buildGraph, LEVEL_Y } from './navGraph.js';

const TYPE_COLOR = {
  walk: 0x7fd6ff,
  crosswalk: 0xffffff,
  stairs: 0xffb347,
  escalator: 0xff5fa2,
  gate: 0x9dff6a,
  door: 0xffe45c,
  vestibule: 0xff8a3d,
  platform: 0xb69cff,
};

function nodeY(n) {
  return n.level === 0 ? walkY(n.x, n.z) : LEVEL_Y[n.level];
}

export default async function nav(ctx) {
  const graph = buildGraph(ctx.escalators);
  const api = {
    nodes: graph.nodes,
    edges: graph.edges,
    byName: graph.byName,
    node: graph.node,
    route: graph.route,
    doors1: graph.doors1,
    doors2: graph.doors2,
  };
  ctx.provide('nav', api);

  if (ctx.debug.has('nav')) {
    const b = new ctx.geo.Builder();
    const lift = 0.06;
    for (const e of graph.edges) {
      const color = ctx.palette.lin(TYPE_COLOR[e.type] || 0xffffff, e.hw > 0 ? 1 : 0.7);
      const ya = (e.type === 'stairs' ? bankY(e.bank, e.bank.axis === 'x' ? e.ax : e.az) : nodeY(e.from)) + lift;
      const yb = (e.type === 'stairs' ? bankY(e.bank, e.bank.axis === 'x' ? e.bx : e.bz) : nodeY(e.to)) + lift;
      const w = 0.035;
      const rx = -e.dz;
      const rz = e.dx;
      const o = 0.06;
      const x0 = e.ax + rx * o + e.dx * 0.15;
      const z0 = e.az + rz * o + e.dz * 0.15;
      const x1 = e.bx + rx * o - e.dx * 0.3;
      const z1 = e.bz + rz * o - e.dz * 0.3;
      b.quad([x0 - rx * w, ya, z0 - rz * w], [x0 + rx * w, ya, z0 + rz * w], [x1 + rx * w, yb, z1 + rz * w], [x1 - rx * w, yb, z1 - rz * w], { color, normal: [0, 1, 0] });
      b.tri([x1 + rx * 0.14, yb, z1 + rz * 0.14], [x1 - rx * 0.05, yb, z1 - rz * 0.05], [x1 + e.dx * 0.26, yb, z1 + e.dz * 0.26], color, [0, 1, 0]);
    }
    const dot = ctx.palette.lin(0xffffff, 1);
    for (const n of graph.nodes) b.box(n.x, nodeY(n) + lift, n.z, 0.14, 0.04, 0.14, { color: dot });
    const mesh = new Mesh(b.build(), ctx.mat.unlit({ vertexColors: true, side: 2 }));
    mesh.name = 'nav-debug';
    ctx.add(mesh, { freeze: true, bloom: false });
  }

  return {
    stats() {
      return { nodes: graph.nodes.length, edges: graph.edges.length };
    },
  };
}
