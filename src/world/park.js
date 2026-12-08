import { Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { LEVEL, LOTS, PARK, STREET_TREES } from '../config.js';
import { createWriter, flowerClump, grassTuft, hedge, pineTree, shrub, streetTree, writerGeometry } from './parkGreen.js';
import { FINISH, benchPrefab, binPrefab, fence, fountainPrefab, gateLampPrefab, lampPrefab, ringXZ } from './parkBuilt.js';

const CX = PARK.center[0];
const CZ = PARK.center[1];
const HALF = PARK.pathWidth / 2;
const RAD = PARK.plazaRadius;
const EDGE = (LOTS.fr.x[1] - LOTS.fr.x[0]) / 2;
const SLAB = LEVEL.street;
const PAVE = SLAB + 0.01;
const LAWN = SLAB + 0.11;
const KERB = SLAB + 0.13;
const PLINTH = SLAB + 0.14;
const SOIL = SLAB + 0.135;
const KW = 0.1;
const IN = EDGE - 0.22;
const OUT = EDGE - 0.02;
const RAIL = EDGE - 0.12;
const PIER = 0.32;
const P1 = HALF + 0.02 + PIER;
const PAD0 = 3.5;
const PADB = 2.0;
const HEDGE_TOP = 0.86;
const Q = Math.PI / 2;
const UP = new Vector3(0, 1, 0);

const QUADS = [
  { id: 'nw', sx: -1, sz: -1, swap: false, padA: true, padB: true, hedgeA: [2.4, 5.55], hedgeB: [2.4, 5.55], shrubs: [[4.3, 4.3, 0.33]] },
  { id: 'ne', sx: 1, sz: -1, swap: false, padA: true, padB: false, hedgeA: [3.6, 5.55], hedgeB: [1.75, 5.55], lamp: [5.0, 3.0], shrubs: [[3.75, 3.95, 0.44], [4.4, 4.45, 0.3]] },
  { id: 'sw', sx: -1, sz: 1, swap: true, padA: true, padB: false, hedgeA: [3.6, 5.55], hedgeB: [1.75, 5.55], lamp: [5.0, 3.0], shrubs: [[3.75, 3.95, 0.44], [4.4, 4.45, 0.3]] },
  { id: 'se', sx: 1, sz: 1, swap: false, padA: false, padB: false, lamp: [5.2, 5.2], border: true, shrubs: [[4.15, 4.15, 0.42], [3.6, 4.4, 0.28], [4.4, 3.6, 0.28]] },
];

const LEAF = [
  { a: [0.022, 0.07, 0.012], b: [0.05, 0.12, 0.016], c: [0.14, 0.12, 0.012], accent: 0.25 },
  { a: [0.028, 0.08, 0.01], b: [0.07, 0.125, 0.014], c: [0.16, 0.115, 0.01], accent: 0.6 },
  { a: [0.018, 0.062, 0.014], b: [0.04, 0.105, 0.02], c: [0.11, 0.12, 0.015], accent: 0.1 },
];
const PINE = { a: [0.014, 0.046, 0.015], b: [0.03, 0.078, 0.02], c: [0.06, 0.085, 0.02], accent: 0.2 };
const HEDGE = { a: [0.012, 0.046, 0.01], b: [0.03, 0.082, 0.014] };
const SHRUB = { a: [0.014, 0.052, 0.012], b: [0.036, 0.09, 0.016], c: [0.08, 0.1, 0.02], accent: 0.15 };
const HERB = { a: [0.02, 0.06, 0.012], b: [0.045, 0.1, 0.018], c: [0.09, 0.1, 0.02], accent: 0.2 };
const REED = { a: [0.05, 0.075, 0.015], b: [0.12, 0.12, 0.03], c: [0.16, 0.12, 0.03], accent: 0.5 };
const STREET_BARK = { a: [0.05, 0.043, 0.034], b: [0.115, 0.105, 0.085] };
const PINE_BARK = { a: [0.048, 0.027, 0.017], b: [0.096, 0.052, 0.029] };
const PETALS = [[0.34, 0.33, 0.3], [0.36, 0.25, 0.04], [0.33, 0.1, 0.06], [0.34, 0.08, 0.14], [0.3, 0.2, 0.26]];

const NOISE = `
float pkHash( vec2 p ) {
  vec3 q = fract( vec3( p.xyx ) * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float pkNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( pkHash( i ), pkHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( pkHash( i + vec2( 0.0, 1.0 ) ), pkHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
`;

const PAVING_SURFACE = `
  {
    vec2 pkP = vWPos.xz - vec2( ${CX.toFixed(2)}, ${CZ.toFixed(2)} );
    float pkR = length( pkP );
    float pkW = max( fwidth( pkP.x ), fwidth( pkP.y ) );
    float pkSharp = clamp( 1.0 - pkW / 0.07, 0.0, 1.0 );
    vec3 pkC = vec3( 0.2 );
    float pkJ = 1.0;
    float pkT = 0.5;
    if ( pkR < ${RAD.toFixed(2)} ) {
      float ri = floor( pkR / 0.4 );
      float rf = fract( pkR / 0.4 );
      float cnt = max( 6.0, floor( 6.2831853 * ( ri + 0.5 ) * 0.4 / 0.34 ) );
      float av = ( atan( pkP.y, pkP.x ) / 6.2831853 + 0.5 ) * cnt + ri * 0.37;
      float af = fract( av );
      float arc = 6.2831853 * max( pkR, 0.2 ) / cnt;
      float jd = min( min( rf, 1.0 - rf ) * 0.4, min( af, 1.0 - af ) * arc );
      pkJ = smoothstep( 0.005, 0.02, jd );
      pkT = pkHash( vec2( floor( av ), ri * 7.0 + 3.0 ) );
      float band = max( step( 6.5, ri ), 1.0 - step( 2.5, ri ) );
      pkC = mix( vec3( 0.135, 0.118, 0.094 ), vec3( 0.06, 0.057, 0.055 ), band );
    } else {
      bool ew = abs( pkP.x ) > abs( pkP.y );
      float along = ew ? pkP.x : pkP.y;
      float across = ew ? pkP.y : pkP.x;
      float ax = abs( across );
      if ( ax > ${HALF.toFixed(2)} ) {
        vec2 sv = pkP / 0.2;
        vec2 sf = fract( sv );
        float jd = min( min( sf.x, 1.0 - sf.x ), min( sf.y, 1.0 - sf.y ) ) * 0.2;
        pkJ = smoothstep( 0.005, 0.02, jd );
        pkT = pkHash( floor( sv ) );
        pkC = vec3( 0.14, 0.13, 0.115 );
      } else if ( ax > ${(HALF - 0.2).toFixed(2)} ) {
        float sv = along / 0.11;
        float sf = fract( sv );
        float jd = min( min( sf, 1.0 - sf ) * 0.11, min( ax - ${(HALF - 0.2).toFixed(2)}, ${HALF.toFixed(2)} - ax ) );
        pkJ = smoothstep( 0.004, 0.016, jd );
        pkT = pkHash( vec2( floor( sv ), across > 0.0 ? 5.0 : 9.0 ) );
        pkC = vec3( 0.1, 0.082, 0.072 );
      } else {
        vec2 hp = vec2( along + across, along - across ) * 0.70710678 / 0.105;
        vec2 hc = floor( hp );
        float hk = mod( hc.x - hc.y, 4.0 );
        vec2 ho = hc - vec2( hk > 0.5 && hk < 1.5 ? 1.0 : 0.0, hk > 1.5 && hk < 2.5 ? 1.0 : 0.0 );
        vec2 hs = hk < 1.5 ? vec2( 2.0, 1.0 ) : vec2( 1.0, 2.0 );
        vec2 hl = hp - ho;
        float jd = min( min( hl.x, hs.x - hl.x ), min( hl.y, hs.y - hl.y ) ) * 0.105;
        pkJ = smoothstep( 0.004, 0.015, jd );
        pkT = pkHash( ho );
        pkC = vec3( 0.2, 0.095, 0.058 );
      }
    }
    float pkN = pkNoise( vWPos.xz * 1.3 ) * 0.6 + pkNoise( vWPos.xz * 6.1 ) * 0.4;
    diffuseColor.rgb = pkC * ( 1.0 + 0.5 * ( pkT - 0.5 ) * pkSharp ) * mix( 0.9, mix( 0.45, 1.0, pkJ ), pkSharp ) * ( 0.8 + 0.4 * pkN );
    roughnessFactor = mix( 0.92, 0.7, pkJ * pkSharp );
  }
`;

const LAWN_SURFACE = `
  {
    vec2 gq = vWPos.xz;
    float gw = max( fwidth( gq.x ), fwidth( gq.y ) );
    float g1 = pkNoise( gq * 0.7 + 3.1 );
    float g2 = pkNoise( gq * 2.9 + 11.0 );
    float g3 = pkNoise( gq * 9.0 );
    float gm = g1 * 0.5 + g2 * 0.32 + g3 * 0.18;
    vec3 gc = mix( vec3( 0.024, 0.074, 0.013 ), vec3( 0.058, 0.122, 0.02 ), smoothstep( 0.28, 0.72, gm ) );
    gc = mix( gc, vec3( 0.1, 0.108, 0.022 ), smoothstep( 0.6, 0.88, g2 ) * 0.35 );
    float gst = sin( ( gq.x - gq.y ) * 3.6 ) * 0.5 + 0.5;
    gc *= 0.94 + 0.12 * gst * clamp( 1.0 - gw / 0.35, 0.0, 1.0 );
    float gs = pkHash( floor( gq * 60.0 ) );
    gc *= 1.0 + ( gs - 0.5 ) * 0.6 * clamp( 1.0 - gw * 42.0, 0.0, 1.0 );
    diffuseColor.rgb = gc;
  }
`;

const WATER_SURFACE = `
  {
    vec2 wq = vWPos.xz - vec2( ${CX.toFixed(2)}, ${CZ.toFixed(2)} );
    float wr = length( wq );
    float wt = uWind * 0.0218166156;
    float w1 = sin( wr * 38.0 - wt * 520.0 );
    float w2 = sin( wq.x * 21.0 + wt * 310.0 ) * sin( wq.y * 17.0 - wt * 275.0 );
    vec2 wd = ( wr > 0.001 ? wq / wr : vec2( 0.0 ) ) * w1 * 0.1 + vec2( w2 ) * 0.05;
    vec3 wn = normalize( vec3( wd.x, 1.0, wd.y ) );
    normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz );
  }
`;

const WIND_VERTEX_PARS = `
attribute vec4 aSway;
uniform float uWind;
varying vec3 vRest;
varying float vFuzz;
`;

const WIND_VERTEX = `
  vRest = position;
  vFuzz = smoothstep( 0.4, 0.45, aSway.z );
  float swT = uWind * 0.0218166156;
  float swG = 0.3 + 0.55 * sin( swT * 37.0 + aSway.y ) + 0.3 * sin( swT * 83.0 + aSway.y * 1.7 + position.x * 0.21 + position.z * 0.13 );
  transformed.xz += vec2( 0.8, -0.6 ) * ( swG * aSway.x * 0.16 );
  float swA = sin( swT * 197.0 + aSway.w + position.y * 2.3 + position.x * 1.1 );
  float swB = sin( swT * 263.0 + aSway.w * 1.37 + position.z * 2.9 - position.y * 1.7 );
  transformed += vec3( swA * 0.022, swB * 0.012, ( swA + swB ) * 0.012 ) * aSway.z;
`;

const WIND_FRAGMENT_PARS = `
varying vec3 vRest;
varying float vFuzz;
float lfHash( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float lfNoise( vec3 p ) {
  vec3 i = floor( p );
  vec3 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  float a = mix( mix( lfHash( i ), lfHash( i + vec3( 1.0, 0.0, 0.0 ) ), f.x ), mix( lfHash( i + vec3( 0.0, 1.0, 0.0 ) ), lfHash( i + vec3( 1.0, 1.0, 0.0 ) ), f.x ), f.y );
  float b = mix( mix( lfHash( i + vec3( 0.0, 0.0, 1.0 ) ), lfHash( i + vec3( 1.0, 0.0, 1.0 ) ), f.x ), mix( lfHash( i + vec3( 0.0, 1.0, 1.0 ) ), lfHash( i + vec3( 1.0, 1.0, 1.0 ) ), f.x ), f.y );
  return mix( a, b, f.z );
}
`;

const WIND_SURFACE = `
  {
    vec3 lp = vRest * 8.0;
    float lw = max( fwidth( lp.x ), max( fwidth( lp.y ), fwidth( lp.z ) ) );
    float lk = clamp( 2.0 - lw * 2.86, 0.0, 1.0 );
    float lf = clamp( 2.0 - lw * 7.4, 0.0, 1.0 );
    vec3 lb = vec3( lfNoise( lp ), lfNoise( lp + vec3( 17.3, 5.1, 9.7 ) ), lfNoise( lp + vec3( 3.9, 23.1, 14.3 ) ) ) - 0.5;
    vec3 lq = vRest * 21.0;
    vec3 lc = vec3( lfNoise( lq + 2.7 ), lfNoise( lq + vec3( 11.3, 7.1, 1.7 ) ), lfNoise( lq + vec3( 5.9, 3.1, 19.3 ) ) ) - 0.5;
    float le = abs( dot( normalize( vViewPosition ), normal ) );
    float ln = ( lb.x + 0.5 ) * 0.62 + ( lc.x + 0.5 ) * 0.38 * lf + 0.19 * ( 1.0 - lf );
    float lt = ( 0.8 * ln - 0.08 ) * ( 1.0 - 0.5 * clamp( vWNrm.y, 0.0, 1.0 ) );
    float la = mix( 1.0, smoothstep( -0.05, 0.07, le - lt ), vFuzz * lk );
    #ifdef OPAQUE
    if ( la < 0.5 ) discard;
    #else
    diffuseColor.a *= la;
    #endif
    float lm = lfNoise( vRest * 2.3 + 4.7 );
    diffuseColor.rgb *= mix( 0.88, 1.1, smoothstep( 0.3, 0.7, lm ) ) * ( 1.0 + lb.y * 0.6 * lk + lc.y * 0.7 * lf );
    normal = normalize( normal + ( viewMatrix * vec4( lb * lk + lc * lf, 0.0 ) ).xyz );
    float ls = lfHash( floor( vRest * 24.0 ) ) - 0.5;
    diffuseColor.rgb *= 1.0 + ls * 0.5 * clamp( 1.4 - lw * 3.0, 0.0, 1.0 );
  }
`;

const BARK_SURFACE = `
  {
    vec3 bp = vRest * vec3( 21.0, 3.2, 21.0 );
    float bw = max( fwidth( bp.x ), max( fwidth( bp.y ), fwidth( bp.z ) ) );
    float bk = clamp( 2.0 - bw * 2.2, 0.0, 1.0 );
    float bf = lfNoise( bp );
    float bg = lfNoise( vRest * vec3( 7.0, 1.1, 7.0 ) + 5.3 );
    diffuseColor.rgb *= mix( 1.0, mix( 0.6, 1.2, smoothstep( 0.2, 0.75, bf * 0.6 + bg * 0.4 ) ), bk );
    vec3 bn = vec3( bf - 0.5, 0.0, lfNoise( bp + vec3( 9.1, 2.7, 4.3 ) ) - 0.5 );
    normal = normalize( normal + ( viewMatrix * vec4( bn, 0.0 ) ).xyz * ( 0.9 * bk ) );
  }
`;

function at(q, a, b) {
  return q.swap ? [CX + q.sx * b, CZ + q.sz * a] : [CX + q.sx * a, CZ + q.sz * b];
}

function sightLimit(x, z) {
  return Math.min(PARK.lowHeight, PARK.sightBase + PARK.sightSlope * Math.min(x - LOTS.fr.x[0], z - LOTS.fr.z[0]));
}

function place(x, y, z, ry = 0) {
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(UP, ry), new Vector3(1, 1, 1));
}

function triangles(geometry) {
  return (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
}

export default async function park(ctx) {
  const { mat, geo, palette, lights } = ctx;
  const rng = ctx.rng('park');
  const group = new Group();
  group.name = 'park';

  const hard = new geo.Builder();
  const metal = new geo.Builder();
  const dark = new geo.Builder();
  const glow = new geo.Builder();
  const paving = new geo.Builder();
  const lawn = new geo.Builder();
  const shade = new geo.Builder();
  const water = new geo.Builder();
  const bark = createWriter();
  const leaf = createWriter();

  const postTone = palette.kelvin(2600);
  const lanternTone = palette.kelvin(2300);
  const bench = benchPrefab(geo);
  const bin = binPrefab(geo);
  const lamp = lampPrefab(geo, palette.kelvin(2600, 7), 3.0 - SLAB);
  const gate = gateLampPrefab(geo, palette.kelvin(2400, 3.2));
  const counts = { benches: 0, bins: 0, lamps: 0, trees: 0, clumps: 0 };

  const shadow = (x0, z0, x1, z1, y) => {
    shade.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], { normal: [0, 1, 0] });
  };

  const theta = Math.asin(HALF / RAD);
  const outline = [];
  const arcTo = (from, to) => {
    for (let i = 0; i <= 10; i++) {
      const a = from + ((to - from) * i) / 10;
      outline.push([CX + Math.cos(a) * RAD, CZ + Math.sin(a) * RAD]);
    }
  };
  arcTo(theta, Q - theta);
  outline.push([CX + HALF, CZ + EDGE], [CX - HALF, CZ + EDGE]);
  arcTo(Q + theta, 2 * Q - theta);
  outline.push([CX - EDGE, CZ + HALF], [CX - EDGE, CZ - HALF]);
  arcTo(2 * Q + theta, 3 * Q - theta);
  outline.push([CX - HALF, CZ - EDGE], [CX + HALF, CZ - EDGE]);
  arcTo(3 * Q + theta, 4 * Q - theta);
  outline.push([CX + EDGE, CZ - HALF], [CX + EDGE, CZ + HALF]);
  paving.flat(outline, PAVE);

  const reach = Math.sqrt(RAD * RAD - HALF * HALF);
  const lawnReach = Math.sqrt((RAD + KW) * (RAD + KW) - (HALF + KW) * (HALF + KW));
  const lawnTheta = Math.atan2(HALF + KW, lawnReach);

  QUADS.forEach((q, qi) => {
    const lawnPts = [];
    for (let i = 0; i <= 10; i++) {
      const t = Q - lawnTheta + ((2 * lawnTheta - Q) * i) / 10;
      lawnPts.push(at(q, (RAD + KW) * Math.cos(t), (RAD + KW) * Math.sin(t)));
    }
    if (q.padA) lawnPts.push(at(q, PAD0 - KW, HALF + KW), at(q, PAD0 - KW, PADB + KW), at(q, IN, PADB + KW));
    else lawnPts.push(at(q, IN, HALF + KW));
    lawnPts.push(at(q, IN, IN));
    if (q.padB) lawnPts.push(at(q, PADB + KW, IN), at(q, PADB + KW, PAD0 - KW), at(q, HALF + KW, PAD0 - KW));
    else lawnPts.push(at(q, HALF + KW, IN));
    lawn.flat(lawnPts, LAWN);

    const band = [];
    for (let i = 0; i <= 10; i++) {
      const t = theta + ((Q - 2 * theta) * i) / 10;
      band.push(at(q, RAD * Math.cos(t), RAD * Math.sin(t)));
    }
    for (let i = 10; i >= 0; i--) {
      const t = theta + ((Q - 2 * theta) * i) / 10;
      band.push(at(q, (RAD + KW) * Math.cos(t), (RAD + KW) * Math.sin(t)));
    }
    hard.prism(band, SLAB, KERB, { color: FINISH.stone });

    const bed = [];
    const bed0 = 0.57;
    const bed1 = Q - 0.57;
    for (let i = 0; i <= 10; i++) {
      const t = bed0 + ((bed1 - bed0) * i) / 10;
      bed.push(at(q, (RAD + KW) * Math.cos(t), (RAD + KW) * Math.sin(t)));
    }
    for (let i = 10; i >= 0; i--) {
      const t = bed0 + ((bed1 - bed0) * i) / 10;
      bed.push(at(q, (RAD + 0.72) * Math.cos(t), (RAD + 0.72) * Math.sin(t)));
    }
    hard.flat(bed, SOIL, { color: FINISH.soil });
    const petalA = PETALS[(qi * 2) % PETALS.length];
    const petalB = PETALS[(qi * 2 + 1) % PETALS.length];
    for (let i = 0; i < 13; i++) {
      const t = bed0 + 0.04 + ((bed1 - bed0 - 0.08) * (i + rng.range(0.2, 0.8))) / 13;
      const r = RAD + KW + rng.range(0.16, 0.48);
      const p = at(q, r * Math.cos(t), r * Math.sin(t));
      flowerClump(leaf, rng, p[0], SOIL, p[1], rng.range(0.13, 0.2), HERB, rng.chance(0.55) ? petalA : petalB, 400 + qi * 40 + i);
      counts.clumps++;
    }

    for (const side of ['A', 'B']) {
      const tr = side === 'A' ? (a, b) => at(q, a, b) : (a, b) => at(q, b, a);
      const rect = (a0, b0, a1, b1) => {
        const p = tr(a0, b0);
        const r = tr(a1, b1);
        return [Math.min(p[0], r[0]), Math.min(p[1], r[1]), Math.max(p[0], r[0]), Math.max(p[1], r[1])];
      };
      const block = (a0, b0, a1, b1, y0, y1, color) => {
        const s = rect(a0, b0, a1, b1);
        hard.boxMinMax([s[0], y0, s[1]], [s[2], y1, s[3]], { color });
      };
      const dir = side === 'A' ? (q.swap ? [q.sx * -1, 0] : [0, q.sz * -1]) : q.swap ? [0, q.sz * -1] : [q.sx * -1, 0];
      const hasPad = side === 'A' ? q.padA : q.padB;
      if (hasPad) {
        block(reach - 0.02, HALF, PAD0 - KW, HALF + KW, SLAB, KERB, FINISH.stone);
        block(PAD0 - KW, HALF, PAD0, PADB + KW, SLAB, KERB, FINISH.stone);
        block(PAD0, PADB, IN, PADB + KW, SLAB, KERB, FINISH.stone);
        const s = rect(PAD0, HALF, IN, PADB);
        paving.flat(geo.rectXZ(s[0], s[1], s[2], s[3]), PAVE);
        const binAt = tr(IN - 0.3, HALF + 0.52);
        const roomy = sightLimit(binAt[0] - 0.2, binAt[1] - 0.2) > PAVE + 0.82;
        const seat = tr(PAD0 + 0.95, HALF + 0.42);
        const ry = Math.atan2(dir[0], dir[1]);
        hard.add(bench.wood, place(seat[0], PAVE, seat[1], ry));
        metal.add(bench.iron, place(seat[0], PAVE, seat[1], ry));
        counts.benches++;
        const lx = Math.abs(dir[0]) > 0.5 ? 0.55 : 1.05;
        const lz = Math.abs(dir[0]) > 0.5 ? 1.05 : 0.55;
        shadow(seat[0] - lx, seat[1] - lz, seat[0] + lx, seat[1] + lz, PAVE + 0.006);
        if (roomy) {
          metal.add(bin, place(binAt[0], PAVE, binAt[1]));
          shadow(binAt[0] - 0.34, binAt[1] - 0.34, binAt[0] + 0.34, binAt[1] + 0.34, PAVE + 0.006);
          counts.bins++;
        }
      } else {
        block(reach - 0.02, HALF, IN, HALF + KW, SLAB, KERB, FINISH.stone);
      }
      block(IN, P1, OUT, side === 'A' ? OUT : IN, SLAB, PLINTH, FINISH.stone);

      const ps = rect(OUT - PIER, HALF + 0.02, OUT, P1);
      const pierTop = Math.min(0.98, sightLimit(ps[0], ps[1]) - 0.015);
      hard.boxMinMax([ps[0], SLAB, ps[1]], [ps[2], pierTop - 0.05, ps[3]], { color: FINISH.stone });
      hard.boxMinMax([ps[0] - 0.02, pierTop - 0.05, ps[1] - 0.02], [ps[2] + 0.02, pierTop, ps[3] + 0.02], { color: FINISH.stoneLight });
      if (pierTop > 0.9) {
        const px = (ps[0] + ps[2]) / 2;
        const pz = (ps[1] + ps[3]) / 2;
        dark.add(gate.dark, place(px, pierTop, pz));
        glow.add(gate.glow, place(px, pierTop, pz));
      }

      const f0 = tr(RAIL, P1 + 0.03);
      const f1 = tr(RAIL, RAIL);
      fence(metal, f0[0], f0[1], f1[0], f1[1], PLINTH, side === 'B');

      const run = side === 'A' ? q.hedgeA : q.hedgeB;
      if (run) {
        const s = rect(5.0, run[0], 5.55, run[1]);
        hedge(leaf, [s[0], LAWN - 0.03, s[1]], [s[2], HEDGE_TOP, s[3]], 70 + qi * 4 + (side === 'A' ? 0 : 1), HEDGE);
        shadow(s[0] - 0.32, s[1] - 0.32, s[2] + 0.32, s[3] + 0.32, LAWN + 0.012);
      }
    }

    for (const s of q.shrubs || []) {
      const p = at(q, s[0], s[1]);
      shrub(leaf, rng, p[0], LAWN, p[1], s[2], SHRUB, 200 + qi * 10 + Math.round(s[0] * 10));
      shadow(p[0] - s[2] * 1.5, p[1] - s[2] * 1.5, p[0] + s[2] * 1.5, p[1] + s[2] * 1.5, LAWN + 0.012);
    }

    if (q.lamp) {
      const p = at(q, q.lamp[0], q.lamp[1]);
      metal.add(lamp.iron, place(p[0], SLAB, p[1]));
      dark.add(lamp.dark, place(p[0], SLAB, p[1]));
      glow.add(lamp.glow, place(p[0], SLAB, p[1]));
      lights.add({ zone: 'street', position: [p[0], 3.0, p[1]], color: postTone, intensity: 110, cutoff: 12, name: `park-post-${q.id}` });
      shadow(p[0] - 0.4, p[1] - 0.4, p[0] + 0.4, p[1] + 0.4, (q.border ? SOIL : LAWN) + 0.014);
      counts.lamps++;
    }

    if (q.border) {
      const strips = [[4.75, 1.5, IN, IN], [1.5, 4.75, 4.75, IN]];
      for (const s of strips) {
        const p = at(q, s[0], s[1]);
        const r = at(q, s[2], s[3]);
        hard.flat(geo.rectXZ(Math.min(p[0], r[0]), Math.min(p[1], r[1]), Math.max(p[0], r[0]), Math.max(p[1], r[1])), SOIL, { color: FINISH.soil });
      }
      const keep = [];
      for (const tree of PARK.tallTrees) keep.push([tree[0], tree[1], 0.42]);
      const lampAt = at(q, q.lamp[0], q.lamp[1]);
      keep.push([lampAt[0], lampAt[1], 0.36]);
      let tries = 0;
      let made = 0;
      while (made < 44 && tries < 400) {
        tries++;
        const strip = strips[rng.chance(0.5) ? 0 : 1];
        const a = rng.range(strip[0] + 0.16, strip[2] - 0.16);
        const b = rng.range(strip[1] + 0.16, strip[3] - 0.16);
        const p = at(q, a, b);
        if (keep.some((k) => Math.hypot(p[0] - k[0], p[1] - k[1]) < k[2])) continue;
        keep.push([p[0], p[1], 0.2]);
        const kind = rng.next();
        const id = 600 + made;
        if (kind < 0.5) flowerClump(leaf, rng, p[0], SOIL, p[1], rng.range(0.13, 0.21), HERB, rng.pick(PETALS), id);
        else if (kind < 0.75) grassTuft(leaf, rng, p[0], SOIL, p[1], rng.range(0.1, 0.15), REED, id);
        else flowerClump(leaf, rng, p[0], SOIL, p[1], rng.range(0.16, 0.26), SHRUB, null, id);
        made++;
        counts.clumps++;
      }
    }
  });

  PARK.tallTrees.forEach((tree, i) => {
    const r = ctx.rng(`park-pine-${i}`);
    pineTree(bark, leaf, r, { x: tree[0], y: SOIL, z: tree[1], top: 7.92, fork: 5.56, radius: 1.27, sway: 1.1, seed: 51 + i * 7, tone: PINE, bark: PINE_BARK });
    hard.flat(ringXZ(tree[0], tree[1], 0.4, 14), SOIL + 0.012, { color: FINISH.mulch });
    shadow(tree[0] - 0.55, tree[1] - 0.55, tree[0] + 0.55, tree[1] + 0.55, SOIL + 0.02);
    counts.trees++;
  });

  STREET_TREES.forEach((tree, i) => {
    const r = ctx.rng(`park-street-tree-${i}`);
    const top = r.range(6.8, 7.4);
    const bottom = r.range(3.75, 3.98);
    const radius = r.range(1.86, 2.1);
    const girth = r.range(0.9, 1.08);
    streetTree(bark, leaf, r, { x: tree.x, y: SLAB, z: tree.z, top, bottom, radius, girth, sway: 1, seed: 11 + i * 5, tone: LEAF[i % LEAF.length], bark: STREET_BARK });
    counts.trees++;
  });

  const fountain = fountainPrefab(geo, palette.kelvin(2300, 6), PAVE, 2.6);
  const centre = place(CX, 0, CZ);
  hard.add(fountain.stone, centre);
  metal.add(fountain.bronze, centre);
  dark.add(fountain.dark, centre);
  glow.add(fountain.glow, centre);
  for (const disc of fountain.water) water.flat(ringXZ(CX, CZ, disc[0], 28), disc[1]);
  lights.add({ zone: 'street', position: [CX, 2.6, CZ], color: lanternTone, intensity: 70, cutoff: 10, name: 'park-lantern' });
  counts.lamps++;

  const wind = { uWind: { value: 0 } };
  const windShader = { uniforms: wind, vertexPars: WIND_VERTEX_PARS, vertex: WIND_VERTEX, fragmentPars: WIND_FRAGMENT_PARS, surface: WIND_SURFACE };
  let tris = 0;
  const add = (geometry, material, name) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    tris += triangles(geometry);
    group.add(mesh);
    return mesh;
  };
  add(paving.build(), mat.std('street', { color: 0xffffff, roughness: 0.85, polygonOffset: 1, shader: { fragmentPars: NOISE, surface: PAVING_SURFACE } }), 'park-paving');
  add(lawn.build(), mat.std('street', { color: 0xffffff, roughness: 0.96, shader: { fragmentPars: NOISE, surface: LAWN_SURFACE } }), 'park-lawn');
  add(hard.build(), mat.std('street', { vertexColors: true, roughness: 0.86 }), 'park-hard');
  add(metal.build(), mat.std('street', { vertexColors: true, roughness: 0.45, metalness: 0.6 }), 'park-metal');
  add(dark.build(), mat.unlit({ vertexColors: true }), 'park-dark');
  add(glow.build(), mat.glow({ vertexColors: true }), 'park-glow');
  add(water.build(), mat.std('street', { color: 0x0b1a1c, roughness: 0.07, shader: { uniforms: wind, fragmentPars: 'uniform float uWind;', surface: WATER_SURFACE } }), 'park-water');
  add(shade.build(), mat.blob({ opacity: 0.5 }), 'park-shade');
  add(writerGeometry(bark), mat.std('street', { vertexColors: true, roughness: 0.92, envIntensity: 1.5, shader: { ...windShader, surface: BARK_SURFACE } }), 'park-bark');
  add(writerGeometry(leaf), mat.std('street', { vertexColors: true, roughness: 0.9, envIntensity: 2.6, shader: windShader }), 'park-leaf');
  ctx.add(group, { freeze: true });

  return {
    frame(t) {
      wind.uWind.value = ctx.timetable.mod(t, ctx.T);
    },
    stats() {
      return { ...counts, triangles: Math.round(tris), meshes: group.children.length };
    },
  };
}
