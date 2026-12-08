import { Color, Vector4 } from 'three';
import { VOIDS } from '../config.js';

const num = (n) => n.toFixed(4);
const vec = (a) => `vec3( ${num(a[0])}, ${num(a[1])}, ${num(a[2])} )`;

function roomsGLSL(ids) {
  let s = 'float stRooms( vec3 p ) {\n  float d = 1e9;\n  float b;\n';
  for (const id of ids) {
    const v = VOIDS.find((o) => o.id === id);
    const c = v.min.map((m, i) => (m + v.max[i]) / 2);
    const h = v.min.map((m, i) => (v.max[i] - m) / 2);
    s += `  b = stBox( p, ${vec(c)}, ${vec(h)} );\n`;
    for (const pl of v.planes || []) s += `  b = max( b, dot( p, ${vec(pl)} ) + ( ${num(pl[3])} ) );\n`;
    s += '  d = min( d, b );\n';
  }
  return `${s}  return d;\n}\n`;
}

const PARS = `
uniform float uKind;
uniform vec3 uAccent;
uniform vec3 uAccentB;
uniform vec3 uDado;
uniform vec4 uRoom;
uniform vec4 uTile;
uniform vec4 uBands;
uniform vec4 uMisc;
uniform vec4 uSlope;
float stHash( vec2 p ) {
  vec3 q = fract( vec3( p.xyx ) * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float stNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( stHash( i ), stHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( stHash( i + vec2( 0.0, 1.0 ) ), stHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
float stFbm( vec2 p ) {
  return 0.5 * stNoise( p ) + 0.3 * stNoise( p * 2.13 + 7.1 ) + 0.2 * stNoise( p * 4.31 + 3.7 );
}
float stLine( float p, float w, float n ) {
  float a = p + 0.5 * w;
  float b = p - 0.5 * w;
  return ( floor( a ) + min( fract( a ) * n, 1.0 ) - floor( b ) - min( fract( b ) * n, 1.0 ) ) / ( n * w );
}
float stGrid( vec2 p, vec2 w, vec2 n ) {
  return 1.0 - ( 1.0 - stLine( p.x, w.x, n.x ) ) * ( 1.0 - stLine( p.y, w.y, n.y ) );
}
float stBand( float h, float a, float b, float e ) {
  return smoothstep( a - e, a + e, h ) * ( 1.0 - smoothstep( b - e, b + e, h ) );
}
float stBox( vec3 p, vec3 c, vec3 h ) {
  vec3 q = abs( p - c ) - h;
  return length( max( q, 0.0 ) ) + min( max( q.x, max( q.y, q.z ) ), 0.0 );
}
`;

const SURFACE = `
{
  vec3 sp = vWPos;
  vec3 sn = normalize( vWNrm );
  vec3 an = abs( sn );
  vec2 sq = an.y > 0.5 ? sp.xz : ( an.x > 0.5 ? sp.zy : sp.xy );
  vec2 sw = fwidth( sq ) + 1e-4;
  float lod = max( sw.x, sw.y );
  vec3 col = diffuseColor.rgb;
  float rough = roughnessFactor;
  float along = uRoom.z < 0.5 ? sp.x : sp.z;
  float lat = uRoom.z < 0.5 ? sp.z : sp.x;
  float floorY = uRoom.x;
  if ( uSlope.w > 0.5 ) floorY = clamp( uRoom.x - ( along - uSlope.x ) * uSlope.y, uSlope.z, uRoom.x );
  float hgt = sp.y - floorY;
  float top = uRoom.y - sp.y;
  float big = stFbm( sq * 0.3 );
  float ey = fwidth( sp.y ) + 1e-4;
  if ( uKind < 0.5 ) {
    float ts = uTile.x;
    float nj = ts / 0.008;
    vec2 t = sq / ts + 0.5 / nj;
    float joint = stGrid( t, sw / ts, vec2( nj ) );
    float tone = stHash( floor( t ) );
    col *= 1.0 + ( tone - 0.5 ) * 0.13 * clamp( 1.0 - lod * 2.5, 0.0, 1.0 );
    col *= 1.0 + ( stNoise( sq * 42.0 ) - 0.5 ) * 0.34 * clamp( 1.0 - lod * 30.0, 0.0, 1.0 );
    col *= mix( 0.84, 1.07, big );
    float ni = uTile.z / uTile.w;
    float inlay = stGrid( sq / uTile.z + 0.5 / ni, sw / uTile.z, vec2( ni ) );
    col = mix( col, uDado, inlay * 0.9 );
    col = mix( col, col * 0.38, joint * 0.85 );
    rough = mix( 0.24, 0.5, stFbm( sq * 0.9 + 11.0 ) );
    rough = mix( rough, 0.85, joint );
  } else if ( uKind < 1.5 ) {
    vec2 ps = uRoom.z < 0.5 ? vec2( 1.2, 0.6 ) : vec2( 0.6, 1.2 );
    vec2 nj = ps / 0.025;
    vec2 t = sq / ps + 0.5 / nj;
    float joint = stGrid( t, sw / ps, nj );
    col *= 0.86 + 0.28 * stHash( floor( t ) ) * clamp( 1.0 - lod * 2.0, 0.0, 1.0 );
    float el = fwidth( lat ) + 1e-4;
    float pipes = stLine( lat / 2.4 + 0.3, el / 2.4, 40.0 ) + stLine( lat / 2.4 + 0.62, el / 2.4, 24.0 );
    col = mix( col, col * 0.4, joint * 0.8 );
    col = mix( col, vec3( 0.16, 0.17, 0.18 ), clamp( pipes, 0.0, 1.0 ) * 0.7 );
    col *= mix( 0.85, 1.1, big );
    rough = 0.9;
  } else if ( uKind < 2.5 ) {
    vec2 ts = uTile.xy;
    vec2 nj = ts / 0.006;
    vec2 t = sq / ts;
    vec2 tw = sw / ts;
    t.x += 0.5 * mod( floor( t.y + 0.5 / nj.y ), 2.0 );
    t += 0.5 / nj;
    float joint = stGrid( t, tw, nj );
    float tone = stHash( floor( t ) );
    float dado = 1.0 - smoothstep( uBands.x - ey, uBands.x + ey, hgt );
    col = mix( col, uDado, dado );
    col *= 1.0 + ( tone - 0.5 ) * 0.1 * clamp( 1.0 - lod * 5.0, 0.0, 1.0 );
    col *= mix( 0.92, 1.05, big );
    col = mix( col, col * 0.42, joint * 0.8 );
    vec2 pj = uTile.zw / 0.03;
    float seam = stGrid( sq / uTile.zw + 0.5 / pj, sw / uTile.zw, pj );
    col = mix( col, col * 0.35, seam * 0.75 );
    float bandA = stBand( hgt, uBands.x, uBands.y, ey );
    float bandB = stBand( hgt, uBands.z, uBands.w, ey );
    col = mix( col, uAccent, bandA );
    col = mix( col, uAccentB, bandB );
    float skirt = 1.0 - smoothstep( 0.1 - ey, 0.1 + ey, hgt );
    col = mix( col, vec3( 0.035, 0.037, 0.04 ), skirt );
    float cap = 1.0 - smoothstep( uMisc.x - ey, uMisc.x + ey, top );
    col = mix( col, vec3( 0.04, 0.043, 0.047 ) * ( 0.8 + 0.4 * big ), cap );
    rough = mix( 0.18, 0.32, tone );
    rough = mix( rough, 0.85, max( max( joint, seam ), max( cap, skirt ) ) );
  } else if ( uKind < 3.5 ) {
    col *= mix( 0.6, 1.15, big );
    col *= 1.0 + ( stNoise( sq * 26.0 ) - 0.5 ) * 0.32 * clamp( 1.0 - lod * 18.0, 0.0, 1.0 );
    float ea = fwidth( along ) + 1e-4;
    float rp = along / 1.6 + 0.00625;
    float ring = stLine( rp, ea / 1.6, 80.0 );
    col *= 0.88 + 0.24 * stHash( vec2( floor( rp ), 3.0 ) ) * clamp( 1.0 - ea * 1.2, 0.0, 1.0 );
    float dl = min( abs( lat - uMisc.y ), abs( lat - uMisc.z ) );
    if ( an.y < 0.5 ) {
      float boards = stLine( sp.y / 0.3 + 0.02, ey / 0.3, 25.0 );
      col *= 1.0 - 0.22 * boards;
      float streak = stNoise( vec2( along * 2.3, sp.y * 0.22 ) );
      col *= mix( 1.0, 0.6, smoothstep( 0.55, 0.9, streak ) );
      col *= mix( 1.06, 0.72, smoothstep( 1.0, 4.6, hgt ) );
      col = mix( col, col * vec3( 1.3, 1.18, 1.0 ), ( 1.0 - smoothstep( 0.0, 0.6, hgt ) ) * 0.6 );
      if ( abs( lat - uRoom.w ) < 0.02 ) {
        float na = abs( mod( along + 2.0, 9.6 ) - 4.8 ) - 0.48;
        float nd = max( na, max( 0.28 - hgt, hgt - 2.15 ) );
        float ne = fwidth( nd ) + 1e-4;
        float inside = 1.0 - smoothstep( - ne, ne, nd );
        float rim = 1.0 - smoothstep( 0.07, 0.07 + ne, abs( nd - 0.02 ) );
        col = mix( col, col * 0.16 * ( 1.7 - 1.2 * smoothstep( 0.28, 2.15, hgt ) ), inside );
        col = mix( col, vec3( 0.2, 0.2, 0.19 ), rim * ( 1.0 - inside ) * 0.7 );
      }
    } else if ( sn.y > 0.5 ) {
      float el = fwidth( lat ) + 1e-4;
      float channel = 1.0 - smoothstep( 0.14 - el, 0.14 + el, dl );
      float bars = stLine( along / 0.09, ea / 0.09, 2.2 );
      col *= vec3( 1.12, 1.08, 1.02 );
      col = mix( col, col * mix( 0.16, 0.42, bars ), channel );
      float rust = exp( - pow( ( dl - 0.75 ) / 0.3, 2.0 ) );
      col = mix( col, col * vec3( 1.3, 0.78, 0.5 ), rust * 0.6 );
      float oil = smoothstep( 0.62, 0.86, stNoise( sq * 0.8 + 5.0 ) ) * ( 1.0 - smoothstep( 1.0, 2.2, dl ) );
      col *= 1.0 - 0.5 * oil;
    } else {
      col *= mix( 0.45, 1.0, smoothstep( 0.3, 1.9, dl ) );
    }
    col = mix( col, col * 0.32, ring * 0.8 );
    rough = 0.93;
  } else {
    col *= mix( 0.8, 1.1, big );
    col *= 1.0 + ( stNoise( sq * 20.0 ) - 0.5 ) * 0.2 * clamp( 1.0 - lod * 14.0, 0.0, 1.0 );
  }
  vec3 ab = sp + sn * 0.1;
  vec3 t1 = an.y > 0.5 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 );
  vec3 t2 = ( an.y > 0.5 || an.x > 0.5 ) ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
  float o1 = clamp( stRooms( ab + t1 * 0.8 ) / 0.8, 0.0, 1.0 );
  float o2 = clamp( stRooms( ab - t1 * 0.8 ) / 0.8, 0.0, 1.0 );
  float o3 = clamp( stRooms( ab + t2 * 0.8 ) / 0.8, 0.0, 1.0 );
  float o4 = clamp( stRooms( ab - t2 * 0.8 ) / 0.8, 0.0, 1.0 );
  float ao = ( 1.0 - 0.5 * o1 * o1 ) * ( 1.0 - 0.5 * o2 * o2 ) * ( 1.0 - 0.5 * o3 * o3 ) * ( 1.0 - 0.5 * o4 * o4 );
  col *= mix( 1.0, ao, uMisc.w );
  diffuseColor.rgb = col;
  roughnessFactor = clamp( rough, 0.05, 1.0 );
}
`;

export const KIND = { floor: 0, ceil: 1, wall: 2, tunnel: 3, plain: 4 };

export function createFinishes(ctx) {
  const texts = new Map();
  const pars = (rooms) => {
    const key = rooms.join(',');
    if (!texts.has(key)) texts.set(key, PARS + roomsGLSL(rooms));
    return texts.get(key);
  };
  return function finish(zone, rooms, o) {
    const tile = o.tile || [0.6, 0.6, 4.8, 0.2];
    const bands = o.bands || [-10, -10, -10, -10];
    const slope = o.slope || [0, 0, 0, 0];
    const uniforms = {
      uKind: { value: o.kind },
      uAccent: { value: new Color(o.accent === undefined ? 0x808080 : o.accent) },
      uAccentB: { value: new Color(o.accentB === undefined ? 0x808080 : o.accentB) },
      uDado: { value: new Color(o.dado === undefined ? 0x808890 : o.dado) },
      uRoom: { value: new Vector4(o.floorY === undefined ? 0 : o.floorY, o.ceilY === undefined ? 100 : o.ceilY, o.axis === 'z' ? 1 : 0, o.far === undefined ? -999 : o.far) },
      uTile: { value: new Vector4(tile[0], tile[1], tile[2], tile[3]) },
      uBands: { value: new Vector4(bands[0], bands[1], bands[2], bands[3]) },
      uMisc: { value: new Vector4(o.topZone === undefined ? -1 : o.topZone, o.track === undefined ? -999 : o.track, o.siding === undefined ? -999 : o.siding, o.ao === undefined ? 1 : o.ao) },
      uSlope: { value: new Vector4(slope[0], slope[1], slope[2], slope[3]) },
    };
    return ctx.mat.std(zone, {
      color: o.color,
      roughness: o.roughness === undefined ? 0.6 : o.roughness,
      envIntensity: o.envIntensity,
      shader: { uniforms, fragmentPars: pars(rooms), surface: SURFACE },
    });
  };
}
