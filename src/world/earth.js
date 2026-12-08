import { BLOCK, STREET } from '../config.js';
import { sdVoids } from '../core/voids.js';

export const uniforms = {};

const HALF = BLOCK.half;
const BOTTOM = BLOCK.bottom;
const ROAD = STREET.roadHalf;
const CURB = STREET.curb;

const IRON = [0.035, 0.05, 0.078];
const GAS = [0.5, 0.36, 0.035];
const PIPE_CONCRETE = [0.21, 0.21, 0.2];
const RUST = [0.17, 0.062, 0.026];
const BLUE = [0.04, 0.1, 0.22];
const GREEN = [0.05, 0.17, 0.09];
const SILVER = [0.3, 0.3, 0.31];

const pipe = (u, y, R, t, wall, fill, bed) => {
  const lift = bed ? (Math.abs(u) < ROAD ? -0.55 : CURB - 0.4) - y : 0;
  return { kind: 0, u, y, reach: R, bound: Math.max(R + 0.34, lift + 0.04), b: [R, t, fill, lift], c: [...wall, 0] };
};
const duct = (u, y, hx, hy, nx, ny, seed) => ({ kind: 1, u, y, reach: hy, bound: Math.max(hx, hy) + 0.12, b: [hx, hy, nx, ny], c: [seed, 0, 0, 0] });
const culvert = (u, y) => ({
  kind: 2, u, y, reach: 1.8, bound: 1.85, b: [0, 0, 0, 0], c: [0, 0, 0, 0],
  inside: [pipe(u + 0.91, y - 0.5, 0.21, 0.03, BLUE, 1, 0), pipe(u + 1.02, y + 0.12, 0.13, 0.025, GREEN, 0, 0), pipe(u + 0.99, y + 0.66, 0.16, 0.05, SILVER, 0, 0)],
});
const trunk = (u, y, R, t, fill) => ({ kind: 3, u, y, reach: R + 0.1, bound: R + 0.3, b: [R, t, fill, 0], c: [0, 0, 0, 0] });
const egg = (u, y, R) => ({ kind: 4, u, y, reach: (R + 0.25) / 0.6, bound: (R + 0.25) / 0.6 + 0.1, b: [R, 0, 0, 0], c: [0, 0, 0, 0] });
const fossil = (u, y, R, only) => ({ kind: 5, u, y, reach: 1.4 * R, bound: 1.4 * R, b: [R, 0, 0, 0], c: [0, 0, 0, 0], only });

const ALONG_X = [
  pipe(4.1, -0.99, 0.19, 0.035, IRON, 1, 1),
  pipe(-3.6, -0.86, 0.105, 0.022, GAS, 0, 1),
  pipe(6.15, -0.97, 0.25, 0.05, PIPE_CONCRETE, 0.24, 1),
  duct(-9.6, -0.93, 0.42, 0.25, 4, 2, 3),
  duct(9.4, -0.72, 0.33, 0.12, 3, 1, 9),
  culvert(-24.6, -11.4),
  egg(-0.9, -4.3, 0.6),
  pipe(-15.2, -2.7, 0.21, 0.03, RUST, -0.78, 0),
  trunk(-8, -23.7, 1.25, 0.2, 0.2),
];

const ALONG_Z = [
  pipe(-4.2, -0.99, 0.19, 0.035, IRON, 1, 1),
  pipe(3.5, -0.86, 0.105, 0.022, GAS, 0, 1),
  pipe(6.15, -0.97, 0.25, 0.05, PIPE_CONCRETE, 0.24, 1),
  duct(9.6, -0.93, 0.42, 0.25, 4, 2, 5),
  duct(-9.4, -0.72, 0.33, 0.12, 3, 1, 13),
  duct(17.6, -0.92, 0.52, 0.27, 2, 1, 21),
  trunk(-1.6, -17.7, 1.45, 0.22, 0.26),
  pipe(1.3, -5.2, 0.55, 0.08, PIPE_CONCRETE, 0.3, 0),
  fossil(-20.5, -23.6, 0.5, 'pz'),
];

const CUTS = [
  { key: 'px', axis: 'x', at: HALF, test: 'n.x > 0.5' },
  { key: 'nx', axis: 'x', at: -HALF, test: 'n.x < - 0.5' },
  { key: 'pz', axis: 'z', at: HALF, test: 'n.z > 0.5' },
  { key: 'nz', axis: 'z', at: -HALF, test: 'n.z < - 0.5' },
];

function fits(cut, o) {
  if (o.only && o.only !== cut.key) return false;
  if (Math.abs(o.u) + o.reach > HALF - 0.4 || o.y - o.reach < BOTTOM + 0.4) return false;
  const x = cut.axis === 'x' ? cut.at : o.u;
  const z = cut.axis === 'x' ? o.u : cut.at;
  return sdVoids(x, o.y, z) - o.reach > 0.5;
}

const buried = [];
const spans = CUTS.map((cut) => {
  const from = buried.length;
  for (const o of cut.axis === 'x' ? ALONG_X : ALONG_Z) {
    if (fits(cut, o)) buried.push(o, ...(o.inside || []));
  }
  return `if ( ${cut.test} ) { i0 = ${from}; i1 = ${buried.length}; }`;
}).join(' else ');

const num = (v) => {
  const s = String(Math.round(v * 10000) / 10000);
  return /[.e]/.test(s) ? s : `${s}.0`;
};
const table = (name, list) => {
  const rows = list.length ? list : [[0, 0, 0, 0]];
  return `const vec4 ${name}[ ${rows.length} ] = vec4[ ${rows.length} ]( ${rows.map((r) => `vec4( ${r.map(num).join(', ')} )`).join(', ')} );`;
};
const tables = [
  table('eUa', buried.map((o) => [o.u, o.y, o.kind, o.bound])),
  table('eUb', buried.map((o) => o.b)),
  table('eUc', buried.map((o) => o.c)),
].join('\n');

export const glsl = `
const float eTau = 6.2831853;
${tables}

float eH1( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}

vec4 eH4( vec2 p ) {
  vec4 p4 = fract( vec4( p.xyxy ) * vec4( 0.1031, 0.103, 0.0973, 0.1099 ) );
  p4 += dot( p4, p4.wzxy + 33.33 );
  return fract( ( p4.xxyz + p4.yzzw ) * p4.zywx );
}

float eVal( vec2 p, float per ) {
  vec2 i = floor( p );
  vec2 f = p - i;
  f = f * f * ( 3.0 - 2.0 * f );
  float x0 = mod( i.x, per );
  float x1 = mod( i.x + 1.0, per );
  return mix( mix( eH1( vec2( x0, i.y ) ), eH1( vec2( x1, i.y ) ), f.x ), mix( eH1( vec2( x0, i.y + 1.0 ) ), eH1( vec2( x1, i.y + 1.0 ) ), f.x ), f.y );
}

float eFade( float c ) {
  return 1.0 - smoothstep( 0.35, 0.85, c );
}

float eCov( float d, float px ) {
  return clamp( 0.5 - d / px, 0.0, 1.0 );
}

float eLine( float d, float w, float px ) {
  return clamp( ( min( w * 0.5, d + px * 0.5 ) - max( - w * 0.5, d - px * 0.5 ) ) / px, 0.0, 1.0 );
}

float eSpeck( vec2 q, float cs, float per, float px ) {
  vec2 g = q / cs;
  vec2 id = floor( g );
  vec4 h = eH4( vec2( mod( id.x, per ), id.y ) );
  float m = eCov( length( g - id - 0.3 - 0.4 * h.xy ) - ( 0.14 + 0.2 * h.z ), px / cs );
  return m * ( h.w - 0.5 ) * 2.0 * eFade( 0.7 * px / cs );
}

vec3 ePebTone( float t, float kind ) {
  vec3 c = mix( vec3( 0.2, 0.19, 0.175 ), vec3( 0.085, 0.09, 0.1 ), smoothstep( 0.05, 0.5, t ) );
  c = mix( c, vec3( 0.19, 0.11, 0.06 ), smoothstep( 0.55, 0.66, t ) * ( 1.0 - smoothstep( 0.78, 0.88, t ) ) );
  c = mix( c, vec3( 0.27, 0.25, 0.21 ), smoothstep( 0.88, 0.97, t ) );
  vec3 k = t < 0.42 ? vec3( 0.135, 0.058, 0.036 ) * ( 0.75 + 0.8 * t ) : ( t < 0.8 ? vec3( 0.15, 0.146, 0.135 ) : vec3( 0.03, 0.03, 0.034 ) );
  return mix( c, k, kind );
}

vec4 ePeb( vec2 q, float cell, float per, float dens, float px, float seed, float kind ) {
  vec2 g = q / cell;
  vec2 b = floor( g - 0.5 );
  vec2 f = g - b;
  float pc = px / cell;
  float best = 0.0;
  vec3 tone = vec3( 0.0 );
  for ( int j = 0; j < 2; j ++ ) {
    for ( int i = 0; i < 2; i ++ ) {
      vec2 o = vec2( float( i ), float( j ) );
      vec2 id = b + o;
      vec4 h = eH4( vec2( mod( id.x, per ), id.y + seed ) );
      float r = 0.2 + 0.3 * h.z;
      vec2 d = f - o - h.xy;
      float an = h.z * 40.0;
      vec2 dr = mix( d, vec2( d.x * cos( an ) - d.y * sin( an ), d.x * sin( an ) + d.y * cos( an ) ), kind );
      float sq = 1.15 + 0.5 * fract( h.z * 7.13 );
      vec2 de = vec2( dr.x, dr.y * sq );
      float dist = mix( length( de ), max( abs( de.x ), abs( de.y ) ) * 1.12, 0.8 * kind ) - r;
      float m = eCov( dist, pc ) * step( h.w, dens );
      if ( m > best ) {
        best = m;
        float lit = ( 0.8 * de.y - 0.6 * de.x ) / r;
        float rim = smoothstep( - 0.35 * r, 0.0, dist );
        tone = ePebTone( h.w / dens, kind ) * ( 0.9 + 0.24 * lit ) * ( 1.0 - 0.45 * rim );
      }
    }
  }
  return vec4( tone, best );
}

vec3 eFill( vec2 q, float px, float nC, float nM, float nF ) {
  vec3 c = mix( vec3( 0.043, 0.035, 0.028 ), vec3( 0.086, 0.067, 0.047 ), clamp( 0.5 + 1.3 * nC, 0.0, 1.0 ) );
  float ash = eVal( vec2( q.x * 0.5, q.y * 3.0 + 33.0 ), 128.0 );
  c = mix( c, vec3( 0.026, 0.026, 0.028 ), 0.6 * smoothstep( 0.64, 0.78, ash ) * eFade( 3.0 * px ) );
  return c * ( 1.0 + 0.5 * nM + 0.5 * nF );
}

vec3 eClay( vec2 q, float px, float ox, float nC, float nM, float nF ) {
  float v = clamp( 0.5 + 1.3 * nC, 0.0, 1.0 );
  vec3 brown = mix( vec3( 0.078, 0.056, 0.039 ), vec3( 0.114, 0.085, 0.057 ), v );
  vec3 blue = vec3( 0.058, 0.065, 0.068 ) * ( 0.85 + 0.4 * v );
  vec3 c = mix( blue, brown, ox );
  float lam = ( eVal( vec2( q.x * 0.375, q.y * 2.5 + 91.0 ), 96.0 ) - 0.5 ) * eFade( 2.5 * px );
  c *= 1.0 + ( 0.34 - 0.16 * ox ) * lam + 0.26 * nM + 0.22 * nF;
  c = mix( c, vec3( 0.074, 0.072, 0.066 ), 0.45 * ox * smoothstep( 0.06, 0.26, nM + 0.6 * nC ) );
  vec2 g = q / vec2( 0.8, 1.5 );
  vec2 id = floor( g );
  vec2 f = g - id;
  vec4 h = eH4( vec2( mod( id.x, 320.0 ), id.y + 5.0 ) );
  float fd = abs( f.x - 0.2 - 0.6 * h.x - ( h.y - 0.5 ) * 0.5 * ( f.y - 0.5 ) ) * 0.8;
  float ends = smoothstep( 0.0, 0.2, f.y ) * ( 1.0 - smoothstep( 0.8, 1.0, f.y ) );
  float fis = eLine( fd, 0.014, px ) * step( h.z, 0.55 ) * ends * eFade( 5.0 * px );
  return c * ( 1.0 - 0.4 * fis );
}

vec3 eGravel( vec2 q, float px, float nC, float nM, float nF, out float lens ) {
  vec3 c = mix( vec3( 0.13, 0.098, 0.055 ), vec3( 0.205, 0.162, 0.094 ), clamp( 0.5 + 1.3 * nC, 0.0, 1.0 ) );
  float yb = ( q.y + 0.6 * nC ) / 0.7;
  float bi = floor( yb );
  float fb = yb - bi;
  float hb = eH1( vec2( bi, 21.0 ) );
  float lc = ( q.y + ( hb - 0.5 ) * 0.8 * q.x ) * 9.0;
  float lam = eLine( abs( fract( lc ) - 0.5 ) / 9.0, 0.02, px ) * eFade( 6.0 * px );
  float bl = eLine( min( fb, 1.0 - fb ) * 0.7, max( 0.02, 0.4 * px ), px );
  lens = 0.2 + 0.8 * fract( hb * 7.31 );
  return c * ( 1.0 - 0.14 * lam ) * ( 1.0 - 0.16 * bl ) * ( 1.0 + 0.3 * nM + 0.55 * nF );
}

vec3 eRock( vec2 q, float px, float g, float below, float nC, float nM, float nF ) {
  float y0 = ( q.y - 0.2125 * q.x + 1.5 * nC + 0.15 * nM ) / 0.8;
  float yy = y0 + 0.2 * sin( y0 * 2.40237 ) + 0.045 * sin( y0 * 6.09833 + 1.0 );
  float sl = 1.0 + 0.4805 * cos( y0 * 2.40237 ) + 0.2744 * cos( y0 * 6.09833 + 1.0 );
  float r = floor( yy );
  float fy = yy - r;
  float rm = mod( r, 68.0 );
  float hr = eH1( vec2( rm, 3.0 ) );
  float ho = eH1( vec2( mod( floor( r * 0.5 ), 34.0 ), 9.0 ) );
  float gx = ( q.x + 0.3 * q.y + 0.3 * nM ) / 1.28 + ho * 37.0;
  float ci = floor( gx );
  float fxr = gx - ci;
  float jc0 = 0.25 + 0.5 * eH1( vec2( mod( ci, 200.0 ), 0.5 ) );
  float side = step( jc0, fxr );
  float cn = ci + 2.0 * side - 1.0;
  float jc1 = 0.25 + 0.5 * eH1( vec2( mod( cn, 200.0 ), 0.5 ) );
  float bi = ci + side - 1.0;
  float lo = mix( fxr + 1.0 - jc1, fxr - jc0, side );
  float hi = mix( jc0 - fxr, 1.0 + jc1 - fxr, side );
  vec4 hb = eH4( vec2( mod( bi, 200.0 ), rm + 17.0 ) );
  float gB = clamp( g + ( hb.x - 0.5 ) * 3.0 * g * ( 1.0 - g ), 0.0, 1.0 );
  float jid = lo < hi ? bi : bi + 1.0;
  float seen = step( eH1( vec2( mod( jid, 200.0 ), rm + 31.0 ) ), 0.25 + 0.5 * g );
  float dx = min( lo, hi ) * 1.28;
  float dy = min( fy, 1.0 - fy ) * 0.8 / sl;
  float rho = 0.02 + 0.1 * gB;
  float d = ( dx < rho && dy < rho ) ? rho - length( vec2( rho - dx, rho - dy ) ) : min( dx, dy );
  d = mix( dy, d, seen );
  float wj = mix( 0.005, 0.013, gB );
  float jm = d < 0.0 ? 1.0 : eLine( d, 2.0 * wj, px );
  vec3 blk = mix( vec3( 0.04, 0.047, 0.058 ), vec3( 0.088, 0.083, 0.068 ), gB ) * ( 0.82 + 0.3 * hr + 0.16 * ( hb.y - 0.5 ) * gB );
  float lam = eLine( abs( fract( fy * 5.0 + hr ) - 0.5 ) * 0.16 / sl, 0.012, px ) * eFade( 8.0 * px );
  blk *= ( 1.0 + 0.3 * nF + 0.25 * nM ) * ( 1.0 - 0.14 * lam );
  blk = mix( blk, vec3( 0.135, 0.1, 0.055 ) * ( 0.9 + 0.5 * nM ), gB * 0.55 * ( 1.0 - smoothstep( 0.0, 0.05 + 0.2 * hb.z, d ) ) );
  vec3 jc = mix( vec3( 0.014, 0.016, 0.02 ), vec3( 0.04, 0.031, 0.022 ), gB );
  vec3 c = mix( blk, jc, jm * mix( 0.7, 0.95, gB ) );
  float rot = 1.0 - smoothstep( 0.1, 1.5, below + 0.9 * nC + 0.4 * nM );
  c = mix( c, vec3( 0.105, 0.088, 0.06 ) * ( 1.0 + 0.4 * nM + 0.5 * nF ), 0.75 * rot * g );
  float vv = ( 0.8 * q.x + 0.6 * q.y + 0.5 * nM ) / 5.12;
  float vi = floor( vv );
  vec4 hv = eH4( vec2( mod( vi, 40.0 ), 77.0 ) );
  float vd = abs( vv - vi - 0.3 - 0.4 * hv.y ) * 5.12;
  float vein = eLine( vd, max( 0.02 + 0.035 * hv.z, 0.45 * px ), px ) * step( hv.x, 0.45 );
  return mix( c, vec3( 0.19, 0.19, 0.185 ), vein * ( 1.0 - gB ) * 0.75 );
}

vec3 eConc( vec2 q, float a, float y, float px, float nM, float nF, float dv, vec2 gr ) {
  vec3 c = vec3( 0.195, 0.2, 0.203 ) * ( 1.0 + 0.2 * nM + 0.22 * nF );
  c *= 1.0 + 0.3 * eSpeck( q, 0.05, 5120.0, px );
  float slab = smoothstep( 0.5, 0.8, abs( gr.y ) );
  float wall = smoothstep( 0.5, 0.8, abs( gr.x ) );
  float ca = a / 4.8 + 0.5;
  float cy = y / 2.6 + 0.37;
  float wl = max( 0.018, 0.7 * px );
  float jl = max( slab * eLine( abs( fract( ca ) - 0.5 ) * 4.8, wl, px ), wall * eLine( abs( fract( cy ) - 0.5 ) * 2.6, wl, px ) );
  c *= 0.95 + 0.1 * mix( eH1( vec2( floor( cy ), 5.0 ) ), eH1( vec2( floor( ca ), 9.0 ) ), slab );
  c *= 1.0 - 0.3 * jl;
  float rb = min( abs( dv - 0.075 ), abs( dv - 0.375 ) );
  float ra = abs( fract( ( slab > 0.5 ? a : y ) / 0.2 ) - 0.5 ) * 0.2;
  c = mix( c, vec3( 0.05, 0.035, 0.03 ), eCov( length( vec2( rb, ra ) ) - 0.016, px ) * eFade( px / 0.03 ) * 0.9 );
  return c * ( 1.0 + 0.14 * exp( - dv * 6.0 ) );
}

vec3 eStreet( vec3 c, vec2 q, float a, float y, float dep, float px, float nM, float nF ) {
  float ax = abs( a );
  float sp = eSpeck( q, 0.08, 3200.0, px );
  if ( ax < ${num(ROAD)} ) {
    vec3 sub = vec3( 0.092, 0.086, 0.074 ) * ( 1.0 + 0.4 * nF + 0.3 * nM ) * ( 1.0 + 0.45 * sp );
    vec3 base = vec3( 0.034, 0.034, 0.037 ) * ( 1.0 + 0.5 * nF ) * ( 1.0 + 1.6 * max( eSpeck( q, 0.04, 6400.0, px ), 0.0 ) );
    c = mix( c, sub, eCov( dep - 0.55, px ) );
    c = mix( c, base, eCov( dep - 0.27, px ) );
    c = mix( c, vec3( 0.016, 0.016, 0.018 ), eCov( dep - 0.09, px ) );
  } else {
    vec3 hard = vec3( 0.1, 0.097, 0.09 ) * ( 1.0 + 0.4 * nF + 0.3 * nM ) * ( 1.0 + 0.4 * sp );
    vec3 sand = vec3( 0.2, 0.158, 0.092 ) * ( 1.0 + 0.4 * nF );
    float sa = a / 0.6;
    float fs = fract( sa );
    vec3 slab = vec3( 0.19, 0.19, 0.185 ) * ( 0.92 + 0.16 * eH1( vec2( floor( sa ), 3.0 ) ) );
    slab *= 1.0 - 0.75 * eLine( min( fs, 1.0 - fs ) * 0.6, max( 0.014, 0.35 * px ), px );
    c = mix( c, hard, eCov( dep - 0.4, px ) );
    c = mix( c, sand, eCov( dep - 0.17, px ) );
    c = mix( c, slab, eCov( dep - 0.12, px ) );
  }
  float dh = min( max( abs( ax - 7.16 ) - 0.26, abs( y + 0.25 ) - 0.09 ), max( abs( ax - 7.26 ) - 0.1, abs( y + 0.08 ) - 0.08 ) );
  c = mix( c, vec3( 0.13, 0.13, 0.125 ) * ( 1.0 + 0.4 * nF ), eCov( dh, px ) );
  float dk = max( abs( ax - 7.08 ) - 0.08, abs( y ) - ${num(CURB)} );
  c *= 1.0 - 0.45 * eCov( dk - 0.014, px );
  return mix( c, vec3( 0.235, 0.235, 0.245 ) * ( 1.0 + 0.5 * nF ), eCov( dk, px ) );
}

vec3 ePipe( vec3 col, vec2 d, float px, float R, float t, vec3 wall, float fill, float bed ) {
  float r = length( d );
  float db = max( abs( d.x ) - ( R + 0.2 ), max( - d.y - R - 0.16, d.y - bed ) );
  vec3 tc = mix( vec3( 0.088, 0.078, 0.062 ), vec3( 0.16, 0.132, 0.086 ), eCov( d.y - R - 0.14, px ) );
  col = mix( col, tc, eCov( db, px ) * step( 0.001, bed ) * 0.82 );
  col *= 1.0 - 0.5 * eCov( r - R - 0.022, px );
  float ri = R - t;
  float lit = dot( d, vec2( - 0.6, 0.8 ) ) / max( r, 0.001 );
  vec3 ic = mix( vec3( 0.007, 0.008, 0.01 ), wall * 0.4, smoothstep( 0.5 * ri, ri, r ) * ( 0.5 - 0.42 * lit ) );
  float af = abs( fill );
  float lv = ( 2.0 * af - 1.0 ) * ri;
  vec3 water = vec3( 0.012, 0.03, 0.038 ) + vec3( 0.04, 0.07, 0.08 ) * ( 1.0 - smoothstep( 0.0, 0.07, lv - d.y ) ) * step( fill, 0.95 );
  vec3 fc = fill > 0.0 ? water : vec3( 0.115, 0.095, 0.062 );
  ic = mix( ic, fc, eCov( d.y - lv, px ) * step( 0.001, af ) );
  col = mix( col, wall * ( 0.85 + 0.28 * lit ), eCov( r - R, px ) );
  return mix( col, ic, eCov( r - ri, px ) );
}

vec3 eDuct( vec3 col, vec2 d, float px, vec2 hs, vec2 n, float seed ) {
  float db = max( abs( d.x ) - hs.x, abs( d.y ) - hs.y );
  col *= 1.0 - 0.5 * eCov( db - 0.022, px );
  vec2 cs = 2.0 * hs / n;
  vec2 g = ( d + hs ) / cs;
  vec2 id = clamp( floor( g ), vec2( 0.0 ), n - 1.0 );
  vec2 f = ( g - id - 0.5 ) * cs;
  float rc = 0.5 * min( cs.x, cs.y ) - 0.026;
  float r = length( f );
  vec4 h = eH4( id + seed );
  vec3 ring = h.x < 0.45 ? vec3( 0.42, 0.13, 0.02 ) : ( h.x < 0.75 ? vec3( 0.05, 0.05, 0.055 ) : vec3( 0.3, 0.3, 0.32 ) );
  vec3 c2 = mix( vec3( 0.185, 0.185, 0.18 ), ring, eCov( r - rc, px ) );
  float rk = rc * ( 0.34 + 0.26 * h.y );
  float kr = length( f - vec2( ( h.z - 0.5 ) * 0.3 * rc, rk + 0.014 - rc ) );
  vec3 cab = mix( vec3( 0.014, 0.014, 0.016 ), vec3( 0.5, 0.24, 0.08 ), eCov( kr - rk * 0.42, px ) );
  vec3 hole = mix( vec3( 0.008, 0.008, 0.01 ), cab, eCov( kr - rk, px ) * step( 0.22, h.w ) );
  c2 = mix( c2, hole, eCov( r - rc + 0.014, px ) );
  return mix( col, c2, eCov( db, px ) );
}

vec3 eCulvert( vec3 col, vec2 d, float px ) {
  vec2 ho = vec2( 1.55, 1.45 );
  float dbl = max( abs( d.x ) - ( ho.x + 0.14 ), abs( d.y + ho.y + 0.05 ) - 0.05 );
  col = mix( col, vec3( 0.15, 0.142, 0.122 ), eCov( dbl, px ) );
  float dOut = max( abs( d.x ) - ho.x, abs( d.y ) - ho.y );
  col *= 1.0 - 0.5 * eCov( dOut - 0.025, px );
  vec2 hi = ho - 0.26;
  vec2 e = abs( d ) - hi;
  float dIn = max( max( e.x, e.y ), ( e.x + e.y + 0.22 ) * 0.7071 );
  float dl = length( ( d - vec2( 0.0, hi.y - 0.05 ) ) * vec2( 0.8, 1.0 ) );
  vec3 ic = vec3( 0.014, 0.017, 0.022 ) + vec3( 0.06, 0.078, 0.1 ) * exp( - 1.5 * dl );
  ic = mix( ic, vec3( 0.07, 0.078, 0.088 ), eCov( d.y + hi.y - 0.09, px ) );
  vec3 steel = vec3( 0.16, 0.17, 0.18 );
  float ds = max( abs( d.x + hi.x - 0.03 ) - 0.022, abs( d.y - 0.08 ) - 0.98 );
  ic = mix( ic, steel * 0.7, eCov( ds, px ) );
  float k = clamp( floor( ( d.y + 0.72 ) / 0.45 ), 0.0, 3.0 );
  vec2 tl = vec2( d.x + hi.x, d.y + 0.62 - 0.45 * k );
  float dt = min( max( abs( tl.x - 0.31 ) - 0.31, abs( tl.y ) - 0.013 ), max( abs( tl.x - 0.61 ) - 0.012, abs( tl.y - 0.03 ) - 0.04 ) );
  ic = mix( ic, steel, eCov( dt, px ) );
  float ci = clamp( floor( ( tl.x - 0.045 ) / 0.108 ), 0.0, 4.0 );
  vec4 h = eH4( vec2( ci + 3.0, k + 11.0 ) );
  float rr = 0.032 + 0.02 * h.x;
  float cr = length( vec2( tl.x - 0.045 - ( ci + 0.5 ) * 0.108, tl.y - 0.013 - rr ) );
  vec3 sheath = h.y < 0.5 ? vec3( 0.012, 0.012, 0.014 ) : ( h.y < 0.68 ? vec3( 0.3, 0.03, 0.02 ) : ( h.y < 0.84 ? vec3( 0.03, 0.09, 0.3 ) : vec3( 0.28, 0.2, 0.03 ) ) );
  vec3 cab = mix( sheath, vec3( 0.5, 0.24, 0.08 ), eCov( cr - rr * 0.42, px ) );
  ic = mix( ic, cab, eCov( cr - rr, px ) * step( h.z, 0.88 ) );
  float dbk = min( min( max( abs( d.x - hi.x + 0.3 ) - 0.3, abs( d.y + 0.73 ) - 0.014 ), max( abs( d.x - hi.x + 0.22 ) - 0.22, abs( d.y + 0.03 ) - 0.014 ) ), max( abs( d.x - hi.x + 0.25 ) - 0.25, abs( d.y - 0.48 ) - 0.014 ) );
  ic = mix( ic, steel, eCov( dbk, px ) );
  float dla = max( abs( d.x ) - 0.3, abs( d.y - hi.y + 0.045 ) - 0.028 );
  ic = mix( ic, vec3( 0.5, 0.6, 0.7 ), eCov( dla, px ) );
  col = mix( col, vec3( 0.205, 0.205, 0.2 ), eCov( dOut, px ) );
  return mix( col, ic, eCov( dIn, px ) );
}

vec3 eTrunk( vec3 col, vec2 d, float px, float R, float t, float fill, float tm ) {
  float r = length( d );
  col = mix( col, vec3( 0.12, 0.118, 0.11 ), eCov( r - R - 0.1, px ) * 0.85 );
  col *= 1.0 - 0.5 * eLine( r - R - 0.1, max( 0.03, 0.6 * px ), px );
  float c = atan( d.y, d.x + 0.00001 ) * ( 7.0 / eTau ) + 0.31;
  float fc = fract( c );
  float lit = dot( d, vec2( - 0.6, 0.8 ) ) / max( r, 0.001 );
  vec3 seg = vec3( 0.215, 0.215, 0.21 ) * ( 0.9 + 0.14 * eH1( vec2( floor( c ), 7.0 ) ) ) * ( 0.88 + 0.2 * lit );
  seg *= 1.0 - 0.55 * eLine( min( fc, 1.0 - fc ) * ( eTau / 7.0 ) * r, max( 0.028, 0.5 * px ), px );
  float ri = R - t;
  vec3 ic = mix( vec3( 0.006, 0.007, 0.009 ), vec3( 0.075, 0.078, 0.08 ), smoothstep( 0.45 * ri, ri, r ) * ( 0.5 - 0.42 * lit ) );
  float lv = ( 2.0 * fill - 1.0 ) * ri;
  float wob = 0.5 + 0.5 * sin( d.x * 9.0 + 1.3 * sin( tm * 3.14159265 ) );
  vec3 wc = vec3( 0.014, 0.034, 0.04 ) + vec3( 0.05, 0.085, 0.095 ) * ( 1.0 - smoothstep( 0.0, 0.1, lv - d.y ) ) * ( 0.7 + 0.3 * wob );
  ic = mix( ic, wc, eCov( d.y - lv, px ) );
  col = mix( col, seg, eCov( r - R, px ) );
  return mix( col, ic, eCov( r - ri, px ) );
}

vec3 eEgg( vec3 col, vec2 d, float px, float R ) {
  float t = 0.25;
  vec2 e = vec2( d.x, d.y > 0.0 ? d.y : d.y * 0.6 );
  float r = length( e );
  col *= 1.0 - 0.5 * eCov( r - R - t - 0.025, px );
  float course = step( R + 0.5 * t, r );
  float c = atan( e.y, e.x + 0.00001 ) * ( 24.0 / eTau ) + course * 0.5;
  float fc = fract( c );
  vec3 brick = mix( vec3( 0.105, 0.04, 0.026 ), vec3( 0.2, 0.085, 0.045 ), eH1( vec2( floor( c ) + 40.0, course + 11.0 ) ) );
  float wm = max( 0.016, 0.4 * px );
  float mort = max( eLine( min( fc, 1.0 - fc ) * ( eTau / 24.0 ) * r, wm, px ), eLine( r - R - 0.5 * t, wm, px ) );
  brick = mix( brick, vec3( 0.14, 0.13, 0.11 ), mort * 0.8 );
  float lit = dot( e, vec2( - 0.6, 0.8 ) ) / max( r, 0.001 );
  vec3 ic = mix( vec3( 0.006, 0.006, 0.007 ), vec3( 0.06, 0.03, 0.02 ), smoothstep( 0.5 * R, R, r ) * ( 0.5 - 0.42 * lit ) );
  float lv = - R * 1.05;
  vec3 wc = vec3( 0.02, 0.03, 0.025 ) + vec3( 0.05, 0.07, 0.06 ) * ( 1.0 - smoothstep( 0.0, 0.07, lv - d.y ) );
  ic = mix( ic, wc, eCov( d.y - lv, px ) );
  col = mix( col, brick, eCov( r - R - t, px ) );
  return mix( col, ic, eCov( r - R, px ) );
}

vec3 eFossil( vec3 col, vec2 d, float px, float R ) {
  float r = max( length( d ), 0.002 );
  float th = atan( d.y, d.x + 0.00001 );
  float w = log( R / r ) / 0.52 + th / eTau;
  float fw = fract( w );
  float fr = fract( th * ( 22.0 / eTau ) );
  float rib = eLine( min( fr, 1.0 - fr ) * ( eTau / 22.0 ) * r, max( 0.05 * r, 0.3 * px ), px );
  float sut = eLine( min( fw, 1.0 - fw ) * 0.52 * r, max( 0.016, 0.5 * px ), px );
  vec3 body = mix( vec3( 0.2, 0.165, 0.1 ), vec3( 0.12, 0.095, 0.062 ), fw );
  body *= 1.0 - 0.3 * rib * ( 1.0 - fw );
  body = mix( body, vec3( 0.04, 0.035, 0.03 ), sut * 0.85 );
  return mix( col, body, eCov( - w * 0.52 * r, px ) );
}

vec3 sectionColor( vec3 p, vec3 n ) {
  bool fx = abs( n.x ) > 0.5;
  float a = fx ? p.z : p.x;
  float s = fx ? ( n.x > 0.0 ? 128.0 - p.z : p.z ) : ( n.z > 0.0 ? 64.0 + p.x : 192.0 - p.x );
  vec2 q = vec2( s, p.y );
  vec2 sa = vec2( dFdx( a ), dFdy( a ) );
  vec2 sy = vec2( dFdx( p.y ), dFdy( p.y ) );
  float px = clamp( max( length( vec2( sa.x, sy.x ) ), length( vec2( sa.y, sy.y ) ) ), 0.003, 1.0 );
  float ax = abs( a );
  float top = ax > ${num(ROAD)} ? ${num(CURB)} : 0.0;
  float dep = top - p.y;
  float dA = sdZone1( p );
  float dB = sdZone2( p );
  float dD = sdZone3( p );
  float dv = min( dA, min( dB, dD ) );
  float dm = max( min( dA, dB ), min( max( dA, dB ), dD ) );
  float conc = min( dv - 0.45, ( dv + dm ) * 0.5 - 0.78 );
  float cM = eCov( conc, px );
  vec2 sd = vec2( dFdx( dv ), dFdy( dv ) );
  float det = sa.x * sy.y - sa.y * sy.x;
  vec2 gr = abs( det ) > 1e-12 ? vec2( sd.x * sy.y - sd.y * sy.x, sa.x * sd.y - sa.y * sd.x ) / det : vec2( 0.0, 1.0 );
  float nM = ( eVal( q * 1.5 + vec2( 0.0, 19.0 ), 384.0 ) - 0.5 ) * 0.62 * eFade( 1.5 * px ) + ( eVal( q * 3.75 + vec2( 0.0, 53.0 ), 960.0 ) - 0.5 ) * 0.38 * eFade( 3.75 * px );
  float nF = ( eVal( q * 9.0 + vec2( 0.0, 7.0 ), 2304.0 ) - 0.5 ) * 0.6 * eFade( 9.0 * px ) + ( eVal( q * 22.0 + vec2( 0.0, 71.0 ), 5632.0 ) - 0.5 ) * 0.4 * eFade( 22.0 * px );
  vec3 col = vec3( 0.2 );
  if ( cM < 0.998 ) {
    vec2 gq = p.xz + 300.0;
    float w1 = eVal( gq * 0.043, 4096.0 ) - 0.5;
    float w2 = eVal( gq * 0.101 + 31.7, 4096.0 ) - 0.5;
    float w3 = eVal( gq * 0.29 + 7.3, 4096.0 ) - 0.5;
    float nC = ( eVal( q * 0.25 + vec2( 0.0, 11.0 ), 64.0 ) - 0.5 ) * 0.6 + ( eVal( q * 0.625 + vec2( 0.0, 47.0 ), 160.0 ) - 0.5 ) * 0.4;
    float dip = 0.011 * ( p.x - p.z );
    float hF = - 2.25 + 0.9 * w2 + 0.45 * w3 + 0.25 * nM + 0.06 * nF;
    float hC = - 7.3 + 2.4 * w1 + 1.1 * w2 + 0.5 * w3 + dip + 0.16 * nM + 0.05 * nF;
    float hG = - 13.2 + 2.8 * w1 - 1.5 * w2 + 0.6 * w3 + dip + 0.2 * nM + 0.05 * nF;
    float hR = - 19.0 - 2.2 * w1 + 2.2 * w2 + 0.8 * w3;
    float b1 = eCov( p.y - hF, px );
    float b2 = eCov( p.y - hC, px );
    float b3 = eCov( p.y - hG, px );
    float wFl = 1.0 - b1;
    float wCl = b1 * ( 1.0 - b2 );
    float wGr = b2 * ( 1.0 - b3 );
    float wRk = b2 * b3;
    float lens = 0.0;
    col = vec3( 0.0 );
    if ( wFl > 0.003 ) col += wFl * eFill( q, px, nC, nM, nF );
    if ( wCl > 0.003 ) col += wCl * eClay( q, px, smoothstep( - 0.45, 0.45, p.y - hC - 1.7 - 1.6 * nC - 0.9 * nM ), nC, nM, nF );
    if ( wGr > 0.003 ) col += wGr * eGravel( q, px, nC, nM, nF, lens );
    if ( wRk > 0.003 ) col += wRk * eRock( q, px, smoothstep( hR - 1.6, hR + 1.6, p.y + 1.2 * nC ), hG - p.y, nC, nM, nF );
    vec3 dens = wFl * vec3( 0.32, 0.24, 0.05 ) + wCl * vec3( 0.0, 0.04, 0.0 ) + wGr * vec3( 0.85 * lens, 0.75 * lens, 0.12 + 0.4 * lens );
    vec3 fade = clamp( 0.56 * vec3( 0.1, 0.25, 0.6 ) / px - 0.6, 0.0, 1.0 );
    vec3 cells = vec3( 0.1, 0.25, 256.0 / 427.0 );
    vec3 pers = vec3( 2560.0, 1024.0, 427.0 );
    col = mix( col, vec3( 0.15, 0.142, 0.128 ), wGr * lens * dot( vec3( 0.22, 0.19, 0.0 ), 1.0 - fade ) );
    int k0 = fade.x > 0.0 ? 0 : ( fade.y > 0.0 ? 1 : 2 );
    for ( int k = k0; k < 3; k ++ ) {
      if ( dens[ k ] * fade[ k ] > 0.003 ) {
        vec4 pb = ePeb( q, cells[ k ], pers[ k ], dens[ k ], px, 3.0 + 34.0 * float( k ), wFl );
        col = mix( col, pb.rgb, pb.a * fade[ k ] );
      }
    }
    float wet = smoothstep( - 0.3, 0.4, - 9.6 + 0.6 * w2 - p.y );
    col *= mix( vec3( 1.0 ), vec3( 0.74, 0.82, 0.9 ), wet * ( 1.0 - 0.6 * wRk ) );
    col *= mix( vec3( 1.1, 1.0, 0.88 ), vec3( 1.0 ), smoothstep( 0.0, 2.0, dep ) );
    if ( dep < 0.8 ) col = eStreet( col, q, a, p.y, dep, px, nM, nF );
    int i0 = 0;
    int i1 = 0;
    ${spans}
    for ( int i = i0; i < i1; i ++ ) {
      vec4 ua = eUa[ i ];
      vec2 d = vec2( a - ua.x, p.y - ua.y );
      if ( abs( d.x ) < ua.w && abs( d.y ) < ua.w ) {
        vec4 ub = eUb[ i ];
        vec4 uc = eUc[ i ];
        if ( ua.z < 0.5 ) col = ePipe( col, d, px, ub.x, ub.y, uc.rgb, ub.z, ub.w );
        else if ( ua.z < 1.5 ) col = eDuct( col, d, px, ub.xy, ub.zw, uc.x );
        else if ( ua.z < 2.5 ) col = eCulvert( col, d, px );
        else if ( ua.z < 3.5 ) col = eTrunk( col, d, px, ub.x, ub.y, ub.z, uTime );
        else if ( ua.z < 4.5 ) col = eEgg( col, d, px, ub.x );
        else col = eFossil( col, d, px, ub.x );
      }
    }
  }
  if ( cM > 0.002 ) col = mix( col, eConc( q, a, p.y, px, nM, nF, dv, gr ), cM );
  float under = smoothstep( 0.5, 0.8, - gr.y );
  col = mix( col, vec3( 0.15, 0.142, 0.122 ) * ( 1.0 + 0.5 * nF ), under * eCov( conc - 0.09, px ) * ( 1.0 - cM ) );
  col *= 1.0 - 0.6 * eLine( conc, max( 0.022, 0.55 * px ), px );
  col *= 0.72 + 0.28 * smoothstep( ${num(BOTTOM)}, - 21.5, p.y );
  float we = max( 0.045, 1.3 * px );
  float dTop = ax >= ${num(ROAD)} ? min( ${num(CURB)} - p.y, length( vec2( ax - ${num(ROAD)}, max( - p.y, 0.0 ) ) ) ) : - p.y;
  float dOut = min( dTop, min( p.y + ${num(-BOTTOM)}, ${num(HALF)} - ax ) );
  float edge = max( eCov( dv - we, px ), eCov( dOut - we, px ) );
  return mix( col, vec3( 0.62, 0.6, 0.55 ), edge );
}
`;
