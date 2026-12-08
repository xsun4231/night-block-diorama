import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { BLOCK, STREET, STREET_TREES } from '../config.js';
import { voidById } from '../core/voids.js';

const R = STREET.roadHalf;
const RET = STREET.curbReturn;
const K = R + RET;
const O = BLOCK.over;
const C = STREET.curb;
const RAMP = 0.9;
const SEG = 28;
const RINGS = 9;
const UP = [0, 1, 0];

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function noiseTexture(rng, size) {
  const count = size * size;
  const data = new Uint8Array(count * 4);
  const chan = new Float32Array(count);
  const specs = [
    [[4, 1], [8, 0.5], [16, 0.28], [32, 0.16], [64, 0.09]],
    [[4, 1], [8, 0.55], [16, 0.3], [32, 0.18], [64, 0.1]],
    [[32, 0.3], [64, 0.6], [128, 1]],
    [[8, 1], [16, 0.6], [32, 0.35], [64, 0.2]],
  ];
  for (let c = 0; c < 4; c++) {
    chan.fill(0);
    for (const [n, amp] of specs[c]) {
      const lattice = new Float32Array(n * n);
      for (let i = 0; i < n * n; i++) lattice[i] = rng.next();
      const k = n / size;
      for (let y = 0; y < size; y++) {
        const fy = y * k;
        const y0 = Math.floor(fy);
        const ty = smooth(fy - y0);
        const y1 = (y0 + 1) % n;
        for (let x = 0; x < size; x++) {
          const fx = x * k;
          const x0 = Math.floor(fx);
          const tx = smooth(fx - x0);
          const x1 = (x0 + 1) % n;
          const a = lattice[y0 * n + x0];
          const b = lattice[y0 * n + x1];
          const d = lattice[y1 * n + x0];
          const e = lattice[y1 * n + x1];
          chan[y * size + x] += amp * (a + (b - a) * tx + (d - a) * ty + (a - b - d + e) * tx * ty);
        }
      }
    }
    if (c === 2) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < count; i++) {
        lo = Math.min(lo, chan[i]);
        hi = Math.max(hi, chan[i]);
      }
      for (let i = 0; i < count; i++) data[i * 4 + c] = Math.round((255 * (chan[i] - lo)) / (hi - lo));
    } else {
      const order = new Uint32Array(count);
      for (let i = 0; i < count; i++) order[i] = i;
      order.sort((p, q) => chan[p] - chan[q]);
      for (let i = 0; i < count; i++) data[order[i] * 4 + c] = Math.round((255 * i) / (count - 1));
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const FRAGMENT_PARS = `
uniform sampler2D uStreetNoise;

float sgSat( float x ) { return clamp( x, 0.0, 1.0 ); }

float sgG( float x ) { return exp( - x * x ); }

float sgHash( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}

float sgBand( float x, float lo, float hi, float fw ) {
  return sgSat( ( min( x + 0.5 * fw, hi ) - max( x - 0.5 * fw, lo ) ) / fw );
}

float sgPulse( float x, float period, float width, float fw ) {
  float a = ( x - 0.5 * fw ) / period;
  float b = ( x + 0.5 * fw ) / period;
  float d = width / period;
  float ia = floor( a ) * d + min( fract( a ), d );
  float ib = floor( b ) * d + min( fract( b ), d );
  return ( ib - ia ) / ( b - a );
}

float sgBox( vec2 p, vec2 h ) {
  vec2 d = abs( p ) - h;
  return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 );
}

float sgSeg( vec2 p, vec2 a, vec2 b ) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 );
  return length( pa - ba * h );
}

float sgTri( vec2 p, vec2 a, vec2 b, vec2 c ) {
  vec2 e0 = b - a;
  vec2 e1 = c - b;
  vec2 e2 = a - c;
  vec2 v0 = p - a;
  vec2 v1 = p - b;
  vec2 v2 = p - c;
  vec2 q0 = v0 - e0 * clamp( dot( v0, e0 ) / dot( e0, e0 ), 0.0, 1.0 );
  vec2 q1 = v1 - e1 * clamp( dot( v1, e1 ) / dot( e1, e1 ), 0.0, 1.0 );
  vec2 q2 = v2 - e2 * clamp( dot( v2, e2 ) / dot( e2, e2 ), 0.0, 1.0 );
  float s = sign( e0.x * e2.y - e0.y * e2.x );
  vec2 d = min( min( vec2( dot( q0, q0 ), s * ( v0.x * e0.y - v0.y * e0.x ) ), vec2( dot( q1, q1 ), s * ( v1.x * e1.y - v1.y * e1.x ) ) ), vec2( dot( q2, q2 ), s * ( v2.x * e2.y - v2.y * e2.x ) ) );
  return - sqrt( d.x ) * sign( d.y );
}

vec2 sgSlab( vec2 p, vec2 size, float jw, vec2 fw, float seed ) {
  vec2 cell = floor( p / size );
  float fade = sgSat( 1.6 - 1.6 * max( fw.x / size.x, fw.y / size.y ) );
  float tone = mix( 0.5, sgHash( cell + seed ), fade );
  float jt = max( sgPulse( p.x + 0.5 * jw, size.x, jw, fw.x ), sgPulse( p.y + 0.5 * jw, size.y, jw, fw.y ) );
  return vec2( tone, jt );
}
`;

const SURFACE = `
{
  vec2 P = vWPos.xz;
  vec2 A = abs( P );
  vec2 fwp = max( fwidth( P ), vec2( 1e-4 ) );
  float fw = max( fwp.x, fwp.y );
  vec2 cq = vec2( 12.0 ) - A;
  float kerb = 5.0 - length( max( cq, 0.0 ) ) - min( max( cq.x, cq.y ), 0.0 );
  vec4 n1 = texture2D( uStreetNoise, P * 0.021 );
  vec4 n2 = texture2D( uStreetNoise, P.yx * 0.093 + vec2( 0.31, 0.67 ) );
  vec4 n3 = texture2D( uStreetNoise, P * 0.71 + vec2( 0.13, 0.57 ) );
  vec2 grain = vec2( n3.b, texture2D( uStreetNoise, P.yx * 0.83 + vec2( 0.71, 0.19 ) ).b ) - 0.5;
  float broad = texture2D( uStreetNoise, P * 0.021 + vec2( 0.5, 0.25 ), 3.5 ).a;
  vec3 col = vec3( 0.03 );
  float rough = 0.85;
  vec2 bump = vec2( 0.0 );
  if ( vWNrm.y < 0.5 ) {
    float lift = 0.55 + 0.45 * sgSat( vWPos.y / 0.16 );
    col = vec3( 0.21, 0.205, 0.195 ) * lift * ( 0.8 + 0.4 * n3.b );
    rough = 0.72;
  } else {
    float pave = sgSat( kerb / fw + 0.5 );
    if ( vWPos.y > 0.15 ) pave = 1.0;
    vec3 roadCol = vec3( 0.03 );
    float roadRough = 0.85;
    vec2 roadBump = vec2( 0.0 );
    vec3 paveCol = vec3( 0.15 );
    float paveRough = 0.82;
    vec2 paveBump = vec2( 0.0 );
    if ( pave < 1.0 ) {
      bool ew = A.x > A.y;
      float along = ew ? A.x : A.y;
      float lat = ew ? - sign( P.x ) * P.y : sign( P.y ) * P.x;
      float fa = ew ? fwp.x : fwp.y;
      float fl = ew ? fwp.y : fwp.x;
      float al = abs( lat );
      float g = mix( 0.02, 0.036, n1.r ) * ( 0.82 + 0.36 * n2.g ) + ( n3.b - 0.5 ) * 0.016;
      float legFade = smoothstep( 8.0, 13.0, along );
      float lane = abs( abs( al - 3.3 ) - 1.6 );
      float trk = sgG( ( lane - 0.8 ) / 0.3 );
      float tracks = trk * legFade;
      float drip = sgG( lane / 0.35 ) * legFade;
      g *= 1.0 + 0.22 * tracks;
      float queue = exp( - max( along - 13.0, 0.0 ) / 9.0 ) * step( 13.0, along ) * step( 0.0, lat );
      vec2 legOff = vec2( ew ? 0.0 : 0.37, P.x + P.y > 0.0 ? 0.11 : 0.53 );
      vec4 rs = texture2D( uStreetNoise, vec2( along * 0.035, lat * 0.21 ) + legOff );
      float rn = rs.a;
      float oil = drip * ( 0.3 + 0.7 * queue ) * ( 0.3 + 0.7 * smoothstep( 0.25, 0.8, rs.r ) );
      g *= 1.0 - 0.4 * oil;
      float soft = max( fw, 0.04 );
      float gw = 1.5 * smoothstep( 0.3, 0.9, n1.g ) + ( n2.r - 0.5 ) * 0.35 - 0.4;
      float gutterWater = sgSat( ( kerb + gw ) / soft );
      float gutterDamp = sgSat( ( kerb + gw + 0.6 ) / 0.6 );
      float lanes = texture2D( uStreetNoise, vec2( along * 0.011, lat * 0.07 ) + legOff.yx, 2.0 ).a;
      float dampN = mix( broad, lanes, legFade );
      float rutWater = 0.75 * smoothstep( 0.8, 0.86, rn ) * smoothstep( 0.7, 0.92, trk ) * legFade;
      float rutDamp = 0.7 * smoothstep( 0.62, 0.86, rn ) * smoothstep( 0.3, 0.9, trk ) * legFade;
      float puddle = max( gutterWater, rutWater );
      float wet = max( 0.85 * smoothstep( 0.38, 0.66, dampN ), max( gutterDamp, rutDamp ) );
      roadRough = mix( 0.9, 0.6, wet ) - 0.06 * tracks;
      roadRough = mix( roadRough, 0.3, oil * 0.7 );
      g *= mix( 1.0, 0.9, wet );
      float ccell = floor( along / 7.0 );
      float chash = sgHash( vec2( ccell + 31.0 * step( 0.0, P.x ), ( ew ? 5.0 : 11.0 ) + 3.0 * step( 0.0, P.y ) ) );
      float cpos = ( ccell + 0.25 + 0.5 * fract( chash * 7.31 ) ) * 7.0;
      float cd = abs( along + ( n2.g - 0.5 ) * 0.9 - cpos );
      float tar = ( 1.0 - smoothstep( 0.012, 0.012 + fa, cd ) ) * step( 0.45, chash ) * step( 13.6, along ) * sgSat( ( 6.9 - al ) / fl ) * 0.7 * min( 1.0, 0.035 / fa );
      g = mix( g, 0.009, tar );
      roadRough = mix( roadRough, 0.3, tar );
      vec2 pcell = floor( P / vec2( 9.0, 5.0 ) );
      float ph = sgHash( pcell + 3.0 );
      if ( ph > 0.8 ) {
        vec2 pc = ( pcell + 0.5 + ( vec2( sgHash( pcell + 7.1 ), sgHash( pcell + 13.7 ) ) - 0.5 ) * 0.4 ) * vec2( 9.0, 5.0 );
        vec2 ph2 = vec2( 1.0 + 2.2 * sgHash( pcell + 1.3 ), 0.6 + 1.1 * sgHash( pcell + 5.9 ) );
        float pd = sgBox( P - pc, ph2 );
        float pm = sgSat( 0.5 - pd / fw );
        float pe = 1.0 - smoothstep( 0.0, 0.025 + fw, abs( pd ) );
        g = mix( g, g * ( 0.62 + 0.5 * sgHash( pcell + 9.4 ) ), pm );
        roadRough = mix( roadRough, roadRough + 0.06, pm );
        g = mix( g, 0.009, pe * 0.7 );
      }
      vec3 rc = vec3( g ) * vec3( 1.0, 0.99, 0.97 );
      float gutter = sgBand( kerb, - 0.3, 0.0, fw );
      rc = mix( rc, vec3( 0.085, 0.083, 0.078 ) * ( 0.7 + 0.5 * n2.g ) * mix( 1.0, 0.6, wet ), gutter );
      float beyond = sgSat( ( along - 12.6 ) / fa + 0.5 );
      float past = sgSat( ( along - 13.0 ) / fa + 0.5 );
      float yel = sgBand( al, 0.05, 0.15, fl ) * beyond;
      float wht = sgBand( al, 3.24, 3.36, fl ) * sgPulse( along - 13.0, 9.0, 3.0, fa ) * past;
      wht += sgBand( al, 6.44, 6.56, fl ) * past;
      wht += sgBand( lat, 0.05, 6.56, fl ) * sgBand( along, 12.6, 13.0, fa );
      wht += sgBand( along, 8.5, 11.5, fa ) * sgPulse( lat + 0.25, 1.0, 0.5, fl ) * sgSat( ( - kerb - 0.04 ) / fw + 0.5 );
      float u = 19.6 - along;
      if ( lat > 0.0 && u > - 0.3 && u < 4.7 ) {
        vec2 p1 = vec2( u, lat - 1.7 );
        float d1 = min( sgBox( p1 - vec2( 1.5, 0.0 ), vec2( 1.5, 0.075 ) ), sgTri( p1, vec2( 2.8, - 0.42 ), vec2( 2.8, 0.42 ), vec2( 4.4, 0.0 ) ) );
        vec2 p2 = vec2( u, lat - 4.9 );
        float d2 = min( sgBox( p2 - vec2( 1.5, - 0.2 ), vec2( 1.5, 0.075 ) ), sgTri( p2, vec2( 2.8, - 0.62 ), vec2( 2.8, 0.22 ), vec2( 4.4, - 0.2 ) ) );
        d2 = min( d2, sgSeg( p2, vec2( 0.9, - 0.2 ), vec2( 1.95, 0.3 ) ) - 0.075 );
        d2 = min( d2, sgTri( p2, vec2( 1.5, 0.28 ), vec2( 2.4, 0.28 ), vec2( 1.95, 0.95 ) ) );
        wht += sgSat( 0.5 - min( d1, d2 ) / fw );
      }
      wht = sgSat( wht );
      float worn = ( 0.68 + 0.32 * smoothstep( 0.3, 0.7, n3.b ) ) * ( 0.8 + 0.2 * n2.g );
      worn *= 1.0 - 0.3 * trk;
      rc = mix( rc, vec3( 0.34, 0.34, 0.32 ) * worn * mix( 1.0, 0.85, wet ), wht * ( 0.55 + 0.45 * worn ) );
      rc = mix( rc, vec3( 0.36, 0.25, 0.04 ) * worn, yel * ( 0.6 + 0.4 * worn ) );
      roadRough = mix( roadRough, 0.55, max( wht, yel ) * 0.6 );
      roadRough = mix( roadRough, 0.4, puddle );
      rc *= mix( 1.0, 0.85, puddle );
      roadCol = rc;
      roadBump = grain * 0.9 * ( 1.0 - 0.6 * wet ) * ( 1.0 - puddle );
    }
    if ( pave > 0.0 ) {
      bool cornerSq = A.x < 12.0 && A.y < 12.0;
      bool quadrant = A.x >= 12.0 && A.y >= 12.0;
      float grime = 0.78 + 0.44 * n1.a;
      float lot = 0.0;
      vec3 pc = vec3( 0.15 );
      vec2 Rd = vec2( P.x + P.y, P.x - P.y ) * 0.70710678;
      vec2 fwd = vec2( fw );
      if ( quadrant ) {
        bool plaza = P.x >= 24.0 || P.y >= 24.0;
        if ( plaza ) {
          vec2 sl = sgSlab( Rd, vec2( 0.85 ), 0.012, fwd, 11.0 );
          vec2 cell = floor( Rd / 0.85 );
          float chk = mod( cell.x + cell.y, 2.0 );
          float cellFade = sgSat( 1.6 - 1.6 * fw / 0.85 );
          float v = mix( 0.172, mix( 0.154, 0.19, chk ), cellFade ) + ( sl.x - 0.5 ) * 0.04;
          float bd = P.x < 24.0 ? P.y - 24.0 : ( P.y < 24.0 ? P.x - 24.0 : 10.0 );
          float border = sgBand( bd, - 1.0, 0.42, fw );
          float bs = P.x < 24.0 ? P.x : P.y;
          float bj = sgPulse( bs + 0.006, 0.8, 0.012, fw );
          v = mix( v, 0.105 * ( 1.0 - 0.5 * bj ), border );
          float rib = P.y >= 24.0 ? sgPulse( P.x - 0.9, 4.8, 0.3, fwp.x ) : 0.0;
          rib = max( rib, P.x >= 24.0 ? sgPulse( P.y - 0.9, 4.8, 0.3, fwp.y ) : 0.0 );
          v = mix( v, 0.1, rib * ( 1.0 - border ) );
          pc = vec3( v ) * vec3( 1.0, 0.98, 0.95 );
          pc = mix( pc, vec3( 0.05 ), sl.y * 0.8 * ( 1.0 - border ) );
          paveRough = 0.58;
        } else if ( max( A.x, A.y ) > 31.0 ) {
          vec2 sl = sgSlab( P, vec2( 0.6 ), 0.01, fwp, 5.0 );
          pc = vec3( 0.13 + ( sl.x - 0.5 ) * 0.04 ) * ( 1.0 - 0.6 * sl.y );
        } else {
          pc = vec3( 0.1 );
          lot = 1.0;
        }
      } else {
        bool alongX = A.x >= 12.0;
        vec2 uvw = alongX ? vec2( P.x, A.y ) : vec2( P.y, A.x );
        vec2 fuv = alongX ? fwp : fwp.yx;
        float wK = sgBand( kerb, - 1.0, 0.15, fw );
        float wS = sgBand( kerb, 0.15, 1.4, fw );
        float wF = sgSat( 1.0 - wK - wS );
        float ks = cornerSq ? atan( cq.y, cq.x ) * 5.0 : uvw.x;
        float kj = sgPulse( ks + 0.006, 0.9, 0.012, fw );
        vec3 kc = vec3( 0.21, 0.205, 0.195 ) * ( 0.85 + 0.3 * n3.b ) * ( 1.0 - 0.55 * kj );
        vec2 sp = P;
        sp.x += 0.055 * mod( floor( sp.y / 0.11 ), 2.0 );
        vec2 ss = sgSlab( sp, vec2( 0.11 ), 0.014, fwp, 23.0 );
        vec3 sc = vec3( 0.105 + ( ss.x - 0.5 ) * 0.05 ) * ( 1.0 - 0.55 * ss.y );
        vec3 fc;
        if ( cornerSq ) {
          vec2 sl = sgSlab( Rd, vec2( 0.42 ), 0.01, fwd, 41.0 );
          fc = vec3( 0.16 + ( sl.x - 0.5 ) * 0.05 ) * ( 1.0 - 0.6 * sl.y );
        } else {
          vec2 fp = vec2( uvw.x, uvw.y - 8.4 );
          float row = floor( fp.y / 0.775 );
          fp.x += 0.3 * mod( row, 2.0 );
          vec2 sl = sgSlab( fp, vec2( 0.6, 0.775 ), 0.01, fuv, alongX ? 0.0 : 37.0 );
          float front = sgBand( uvw.y, 11.5, 12.5, fuv.y );
          fc = vec3( 0.15 + ( sl.x - 0.5 ) * 0.06 ) * ( 1.0 - 0.6 * sl.y ) * mix( 1.0, 0.68, front );
        }
        pc = ( kc * wK + sc * wS + fc * wF ) * vec3( 1.0, 0.985, 0.96 );
      }
      float pwet = smoothstep( 0.3, 0.95, n1.a * 0.7 + n2.r * 0.3 ) * ( 1.0 - lot );
      pc *= mix( grime, 1.0, lot ) * mix( 1.0, 0.86, pwet );
      paveRough -= 0.2 * pwet;
      float tact = 0.0;
      if ( cornerSq ) tact = sgBand( kerb, 0.3, 0.9, fw ) * sgSat( ( 11.5 - max( A.x, A.y ) ) / fw + 0.5 );
      if ( P.x * P.y < 0.0 ) {
        vec2 sa = P.x < 0.0 ? P : P.yx;
        tact = max( tact, sgBand( sa.x, - 29.35, - 28.75, fw ) * sgBand( sa.y, 27.5, 29.3, fw ) );
        tact = max( tact, sgBand( sa.x, - 30.75, - 30.15, fw ) * sgBand( sa.y, 29.4, 31.85, fw ) );
      }
      if ( tact > 0.0 ) {
        float dots = sgPulse( P.x, 0.12, 0.07, fwp.x ) * sgPulse( P.y, 0.12, 0.07, fwp.y );
        float tj = max( sgPulse( P.x + 0.006, 0.36, 0.012, fwp.x ), sgPulse( P.y + 0.006, 0.36, 0.012, fwp.y ) );
        vec3 tc = vec3( 0.34, 0.23, 0.035 ) * ( 0.62 + 1.0 * dots ) * ( 1.0 - 0.6 * tj );
        pc = mix( pc, tc * grime, tact );
        paveRough = mix( paveRough, 0.6, tact );
      }
      paveCol = pc;
      paveBump = grain * 0.4 * ( 1.0 - lot );
    }
    col = mix( roadCol, paveCol, pave );
    rough = mix( roadRough, paveRough, pave );
    bump = mix( roadBump, paveBump, pave );
  }
  diffuseColor.rgb = col;
  roughnessFactor = clamp( rough, 0.04, 1.0 );
  metalnessFactor = 0.0;
  normal = normalize( normal + mat3( viewMatrix ) * vec3( bump.x, 0.0, bump.y ) );
}
`;

function groundGeometry(geo) {
  const b = new geo.Builder();
  const top = K - (RET - RAMP);
  const step = RAMP / RINGS;
  const flat = (x0, z0, x1, z1, y) => b.flat(geo.rectXZ(x0, z0, x1, z1), y, {});
  flat(-R, -R, R, R, 0);
  for (const q of [-1, 1]) {
    flat(q * R, -R, q * K, R, 0);
    flat(q * K, -R, q * O, R, 0);
    flat(-R, q * R, R, q * K, 0);
    flat(-R, q * K, R, q * O, 0);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const at = (rho, i) => {
        const th = (i / SEG) * Math.PI * 0.5;
        const cs = i === SEG ? 0 : Math.cos(th);
        const sn = i === 0 ? 0 : Math.sin(th);
        const x = sx * (K - rho * cs);
        const z = sz * (K - rho * sn);
        const s = Math.max(0, Math.min(1, (RET - rho) / RAMP));
        return [x, rho >= RET ? 0 : rho <= RET - RAMP ? C : C * smooth(s), z];
      };
      const corner = [sx * R, 0, sz * R];
      const centre = [sx * K, C, sz * K];
      for (let i = 0; i < SEG; i++) {
        b.tri(corner, at(RET, i), at(RET, i + 1), null, UP);
        for (let j = 0; j < RINGS; j++) {
          const r0 = j === 0 ? RET : RET - j * step;
          const r1 = j === RINGS - 1 ? RET - RAMP : RET - (j + 1) * step;
          b.quad(at(r0, i), at(r0, i + 1), at(r1, i + 1), at(r1, i), { normal: UP });
        }
        b.tri(centre, at(RET - RAMP, i), at(RET - RAMP, i + 1), null, UP);
      }
      for (let j = 0; j < RINGS; j++) {
        const r0 = j === 0 ? RET : RET - j * step;
        const r1 = j === RINGS - 1 ? RET - RAMP : RET - (j + 1) * step;
        b.tri([sx * K, C, sz * R], at(r0, SEG), at(r1, SEG), null, [-sx, 0, 0]);
        b.tri([sx * R, C, sz * K], at(r0, 0), at(r1, 0), null, [0, 0, -sz]);
      }
      b.quad([sx * K, 0, sz * R], [sx * O, 0, sz * R], [sx * O, C, sz * R], [sx * K, C, sz * R], { normal: [0, 0, -sz] });
      b.quad([sx * R, 0, sz * K], [sx * R, 0, sz * O], [sx * R, C, sz * O], [sx * R, C, sz * K], { normal: [-sx, 0, 0] });
      for (const [u0, w0, u1, w1] of [[K, R, O, top], [K, top, O, K], [R, K, top, O], [top, K, K, O]]) {
        b.quad([sx * u0, C, sz * w0], [sx * u1, C, sz * w0], [sx * u1, C, sz * w1], [sx * u0, C, sz * w1], { normal: UP });
      }
    }
  }
  const a = voidById('stairA');
  const s = voidById('stairB');
  flat(K, K, O, O, C);
  flat(-O, -O, -K, -K, C);
  b.flat([[-O, K], [-K, K], [-K, O], [a.max[0], O], [a.max[0], a.min[2]], [a.min[0], a.min[2]], [a.min[0], O], [-O, O]], C, {});
  b.flat([[K, -O], [O, -O], [O, s.min[2]], [s.min[0], s.min[2]], [s.min[0], s.max[2]], [O, s.max[2]], [O, -K], [K, -K]], C, {});
  const g = b.build();
  const P = g.attributes.position;
  const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    if (N.getY(i) < 0.5) continue;
    const x = P.getX(i);
    const z = P.getZ(i);
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (ax < R || az < R || ax > K || az > K) {
      N.setXYZ(i, 0, 1, 0);
      continue;
    }
    const dx = K - ax;
    const dz = K - az;
    const rho = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, (RET - rho) / RAMP));
    const slope = rho > 1e-6 ? (-C * 6 * t * (1 - t)) / RAMP / rho : 0;
    const nx = slope * Math.sign(x) * dx;
    const nz = slope * Math.sign(z) * dz;
    const len = Math.hypot(nx, 1, nz);
    N.setXYZ(i, nx / len, 1 / len, nz / len);
  }
  return g;
}

function drawManhole(g, cx, cy, r, kind) {
  g.fillStyle = '#4b4a46';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#23221f';
  g.beginPath();
  g.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  g.clip();
  if (kind === 0) {
    g.strokeStyle = '#6e6c66';
    g.lineWidth = 5;
    for (const k of [0.34, 0.56, 0.78]) {
      g.beginPath();
      g.arc(cx, cy, r * k, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r * 0.36, cy + Math.sin(a) * r * 0.36);
      g.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84);
      g.stroke();
    }
  } else {
    g.fillStyle = '#6b6963';
    for (let y = -r; y < r; y += 15) {
      for (let x = -r; x < r; x += 15) g.fillRect(cx + x + 3, cy + y + 3, 9, 9);
    }
  }
  g.restore();
  g.fillStyle = '#3a3936';
  g.beginPath();
  g.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0b0b0a';
  for (const k of [-1, 1]) {
    g.beginPath();
    g.arc(cx + k * r * 0.6, cy, r * 0.045, 0, Math.PI * 2);
    g.fill();
  }
}

function drawTreeGrate(g, x0, y0, s) {
  g.fillStyle = '#403f3b';
  g.fillRect(x0, y0, s, s);
  const cx = x0 + s / 2;
  const cy = y0 + s / 2;
  g.strokeStyle = '#090908';
  g.lineWidth = 6;
  g.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    const a = ((i + 0.5) / 44) * Math.PI * 2;
    const reach = (s * 0.44) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * s * 0.27, cy + Math.sin(a) * s * 0.27);
    g.lineTo(cx + Math.cos(a) * Math.min(reach, s * 0.6), cy + Math.sin(a) * Math.min(reach, s * 0.6));
    g.stroke();
  }
  g.lineCap = 'butt';
  g.strokeStyle = '#6a6862';
  g.lineWidth = 8;
  g.strokeRect(x0 + 6, y0 + 6, s - 12, s - 12);
  g.beginPath();
  g.arc(cx, cy, s * 0.235, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#1b1a18';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx, y0);
  g.lineTo(cx, y0 + s);
  g.moveTo(x0, cy);
  g.lineTo(x0 + s, cy);
  g.stroke();
}

function drawGully(g, x0, y0, w, h) {
  g.fillStyle = '#55534e';
  g.fillRect(x0, y0, w, h);
  g.fillStyle = '#080807';
  const n = 9;
  const pitch = (w - 28) / n;
  for (let i = 0; i < n; i++) g.fillRect(x0 + 14 + i * pitch + pitch * 0.2, y0 + 14, pitch * 0.55, h - 28);
  g.strokeStyle = '#2a2926';
  g.lineWidth = 4;
  g.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
}

function drawCover(g, x0, y0, w, h) {
  g.fillStyle = '#57554f';
  g.fillRect(x0, y0, w, h);
  g.strokeStyle = '#74726b';
  g.lineWidth = 3;
  for (let y = 10; y < h - 6; y += 12) {
    for (let x = 10; x < w - 6; x += 12) {
      const d = ((x + y) / 12) % 2 < 1 ? 1 : -1;
      g.beginPath();
      g.moveTo(x0 + x - 3, y0 + y - 3 * d);
      g.lineTo(x0 + x + 3, y0 + y + 3 * d);
      g.stroke();
    }
  }
  g.strokeStyle = '#1d1c1a';
  g.lineWidth = 5;
  g.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  g.beginPath();
  g.moveTo(x0 + w / 2, y0);
  g.lineTo(x0 + w / 2, y0 + h);
  g.stroke();
  g.fillStyle = '#0a0a09';
  g.fillRect(x0 + w * 0.22, y0 + h * 0.44, 16, 8);
  g.fillRect(x0 + w * 0.72, y0 + h * 0.44, 16, 8);
}

function drawSoil(g, x0, y0, s, rng) {
  g.fillStyle = '#1d1711';
  g.fillRect(x0, y0, s, s);
  for (let i = 0; i < 900; i++) {
    const v = 18 + Math.floor(rng.next() * 34);
    g.fillStyle = `rgb(${v + 10},${v},${Math.floor(v * 0.7)})`;
    const d = 1 + rng.next() * 4;
    g.fillRect(x0 + rng.next() * s, y0 + rng.next() * s, d, d);
  }
}

const ATLAS = { w: 1024, h: 512 };

function region(x, y, w, h) {
  return { u0: x / ATLAS.w, u1: (x + w) / ATLAS.w, v1: 1 - y / ATLAS.h, v0: 1 - (y + h) / ATLAS.h };
}

const REGION = {
  manholeA: region(0, 0, 256, 256),
  manholeB: region(256, 0, 256, 256),
  tree: region(512, 0, 256, 256),
  gully: region(768, 0, 256, 128),
  cover: region(768, 128, 256, 128),
  soil: region(0, 256, 256, 256),
};

function uvAt(rg, s, t) {
  return [rg.u0 + (rg.u1 - rg.u0) * s, rg.v0 + (rg.v1 - rg.v0) * t];
}

function decalDisc(b, x, y, z, r, rg, turn, inset) {
  const n = 24;
  const k = inset === undefined ? 0.5 : inset;
  const c = uvAt(rg, 0.5, 0.5);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (a) => {
      const uv = uvAt(rg, 0.5 + Math.cos(a + turn) * k, 0.5 + Math.sin(a + turn) * k);
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r, uv[0], uv[1]];
    };
    b.tri([x, y, z, c[0], c[1]], p(a0), p(a1), null, UP);
  }
}

function decalRect(b, x, y, z, hx, hz, rg, quarter) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const pts = corners.map(([cx, cz], i) => {
    const src = corners[(i + (quarter || 0)) % 4];
    const uv = uvAt(rg, 0.5 + src[0] * 0.5, 0.5 + src[1] * 0.5);
    return [x + cx * hx, y, z + cz * hz, uv[0], uv[1]];
  });
  b.tri(pts[0], pts[1], pts[2], null, UP);
  b.tri(pts[0], pts[2], pts[3], null, UP);
}

function decalTreeGrate(b, x, y, z, half, hole, rg) {
  const n = 32;
  const ring = (a, inner) => {
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const reach = inner ? hole : half / Math.max(Math.abs(cs), Math.abs(sn));
    const uv = uvAt(rg, 0.5 + (cs * reach) / (2 * half), 0.5 + (sn * reach) / (2 * half));
    return [x + cs * reach, y, z + sn * reach, uv[0], uv[1]];
  };
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    b.tri(ring(a0, true), ring(a0, false), ring(a1, false), null, UP);
    b.tri(ring(a0, true), ring(a1, false), ring(a1, true), null, UP);
  }
}

const MANHOLES = [
  [-24.5, 1.7, 0], [-3.2, -1.7, 1], [22.4, -4.9, 0], [27.5, 1.7, 1], [1.7, -20, 1], [-4.9, -27, 0], [-1.7, 3.6, 0], [4.9, 21, 1], [-1.7, 28.5, 0], [-15.5, -4.9, 1],
];

const COVERS = [
  [10.1, 20.6, 0], [-9.6, -16.2, 1], [-19.4, 9.7, 0], [22.8, -10.2, 1], [-10.3, 22.2, 1], [15.2, 10.4, 0], [28.6, 9.4, 1], [9.4, -26.3, 0],
];

function ironwork(ctx) {
  const rng = ctx.rng('street-ironwork');
  const map = ctx.text.canvasTexture(ATLAS.w, ATLAS.h, (g) => {
    g.fillStyle = '#45443f';
    g.fillRect(0, 0, ATLAS.w, ATLAS.h);
    drawManhole(g, 128, 128, 128, 0);
    drawManhole(g, 384, 128, 128, 1);
    drawTreeGrate(g, 512, 0, 256);
    drawGully(g, 768, 0, 256, 128);
    drawCover(g, 768, 128, 256, 128);
    drawSoil(g, 0, 256, 256, rng);
  });
  const b = new ctx.geo.Builder();
  const lift = 0.005;
  for (const [x, z, kind] of MANHOLES) decalDisc(b, x, lift, z, 0.36, kind ? REGION.manholeB : REGION.manholeA, rng.range(0, 6.28));
  for (const [x, z, quarter] of COVERS) decalRect(b, x, C + lift, z, quarter ? 0.24 : 0.36, quarter ? 0.36 : 0.24, REGION.cover, quarter);
  for (const leg of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (const d of [15.6, 24.4]) {
        decalRect(b, leg * d, lift, side * (R - 0.17), 0.25, 0.15, REGION.gully, 0);
        decalRect(b, side * (R - 0.17), lift, leg * d, 0.15, 0.25, REGION.gully, 1);
      }
    }
  }
  for (const t of STREET_TREES) {
    decalTreeGrate(b, t.x, C + 0.012, t.z, 0.5, 0.22, REGION.tree);
    decalDisc(b, t.x, C + 0.004, t.z, 0.24, REGION.soil, rng.range(0, 6.28), 0.45);
  }
  const material = ctx.mat.std('street', {
    color: 0xffffff,
    map,
    roughness: 0.5,
    metalness: 0.6,
    polygonOffset: 2,
    shader: {
      surface: `
{
  float ink = smoothstep( 0.012, 0.06, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
  float earth = step( 1.5, diffuseColor.r / max( diffuseColor.b, 1e-4 ) );
  metalnessFactor *= ink * ( 1.0 - earth );
  roughnessFactor = mix( 1.0, roughnessFactor, ink * ( 1.0 - earth ) );
}
`,
    },
  });
  const mesh = new Mesh(b.build(), material);
  mesh.name = 'street-ironwork';
  return mesh;
}

export function buildGround(ctx) {
  const noise = noiseTexture(ctx.rng('street-noise'), 256);
  const material = ctx.mat.std('street', {
    color: 0xffffff,
    roughness: 0.85,
    shader: {
      uniforms: { uStreetNoise: { value: noise } },
      fragmentPars: FRAGMENT_PARS,
      surface: SURFACE,
    },
  });
  const ground = new Mesh(groundGeometry(ctx.geo), material);
  ground.name = 'street-ground';
  return { ground, ironwork: ironwork(ctx) };
}
