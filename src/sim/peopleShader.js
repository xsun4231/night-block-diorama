import { RIG } from './peopleBody.js';

const f = (v) => v.toFixed(4);
const HIP = f(RIG.hipY);
const KNEE = f(RIG.kneeY);
const ANKLE = f(RIG.ankleY);
const SHOULDER = f(RIG.shoulderY);
const ELBOW = f(RIG.elbowY);
const BELT = f(RIG.beltY);
const THIGH = f(RIG.hipY - RIG.kneeY);
const SHIN = f(RIG.kneeY - RIG.ankleY);
const UPPER = f(RIG.shoulderY - RIG.elbowY);
const REACH = f(RIG.hipY - RIG.ankleY);

const vertexPars = `
attribute vec4 aRig;
attribute float aShade;
attribute vec4 iPos;
attribute vec4 iAnim;
attribute vec4 iLightE;
attribute vec4 iLightD;
attribute vec4 iLookA;
attribute vec4 iLookB;
attribute vec4 iLookC;
attribute vec4 iLookD;
varying vec3 vPplN;
varying vec3 vPplA;
varying vec3 vPplE;
varying vec4 vPplD;
varying vec2 vPplW;
varying float vPplH;

vec3 pplColor( float v ) {
  float b = floor( v / 65536.0 );
  float g = floor( ( v - b * 65536.0 ) / 256.0 );
  float r = v - b * 65536.0 - g * 256.0;
  vec3 c = vec3( r, g, b ) / 255.0;
  return c * c;
}

float pplBit( float flags, float n ) {
  return step( 0.5, fract( flags * exp2( - n ) ) );
}

vec2 pplTurn( vec2 v, float a ) {
  float c = cos( a );
  float s = sin( a );
  return vec2( v.x * c + v.y * s, v.y * c - v.x * s );
}

vec3 pplFoot( float psi, float pose, float stride, float slope, float stand ) {
  float c = fract( psi * 0.15915494 );
  float z;
  float pitch;
  float lift = 0.0;
  if ( c < 0.5 ) {
    float st = c * 2.0;
    z = stride * ( 0.5 - st );
    pitch = 0.75 * smoothstep( 0.5, 1.0, st ) - 0.3 * ( 1.0 - smoothstep( 0.0, 0.18, st ) );
  } else {
    float sw = c * 2.0 - 1.0;
    float e = sw * sw * ( 3.0 - 2.0 * sw );
    z = stride * ( 2.0 * e - sw - 0.5 );
    pitch = mix( 0.75, - 0.3, smoothstep( 0.05, 0.95, sw ) );
    lift = 0.06 * sin( 3.14159265 * sw );
  }
  pitch *= pose;
  z = z * pose + stand;
  float sp = sin( pitch );
  float cp = cos( pitch );
  float ay = pitch > 0.0 ? 0.07 * cp + 0.14 * sp : 0.07 * cp - 0.06 * sp;
  float az = pitch > 0.0 ? z + 0.14 + 0.07 * sp - 0.14 * cp : z - 0.06 + 0.07 * sp + 0.06 * cp;
  return vec3( ay + lift * pose + slope * az, az, pitch );
}

vec2 pplLeg( vec3 foot, float hipY ) {
  vec2 d = vec2( foot.x - hipY, foot.y );
  float len = clamp( length( d ), 0.1, ${REACH} - 0.002 );
  float base = atan( d.y, - d.x );
  float bend = acos( len / ${REACH} );
  return vec2( base + bend, base - bend );
}
`;

const vertex = `
{
  float pType = aRig.x;
  float pSlot = aRig.y;
  float pW = aRig.z;
  float pFlags = iLookC.w;
  float pTall = iLookC.x;
  float pWide = iLookC.y;
  float pPose = iAnim.y;
  float pSlope = iLightD.w;
  float pGrade = min( abs( pSlope ) * 1.732, 1.0 );
  float pGait = iAnim.x * ( 1.0 + pGrade );
  float pSide = position.x < 0.0 ? - 1.0 : 1.0;
  vec3 pP = position;
  vec3 pN = normal;
  if ( aRig.w > 0.5 ) pP = mix( vec3( 0.0, 1.2, 0.0 ), pP, pplBit( pFlags, aRig.w ) );
  pP.xz *= pWide;
  pN.y *= pWide;
  float pCg = cos( pGait );
  float pSg = sin( pGait );
  float pStride = 0.725 / pTall * ( 1.0 - 0.5 * pGrade );
  float pHip = ${HIP} - pPose * ( 0.035 + 0.0325 * pGrade + ( 0.025 + 0.0175 * pGrade ) * cos( 2.0 * pGait ) );
  float pSway = 0.02 * pSg * pPose;
  float pStand = iLookD.z * ( 1.0 - pPose );
  if ( pType > 0.5 && pType < 3.5 ) {
    vec3 foot = pplFoot( pGait + ( pSide > 0.0 ? 0.0 : 3.14159265 ), pPose, pStride, pSlope, pSide * pStand );
    vec2 leg = pplLeg( foot, pHip );
    vec2 knee = vec2( pHip, 0.0 ) + ${THIGH} * vec2( - cos( leg.x ), sin( leg.x ) );
    if ( pType < 1.5 ) {
      pP.yz = vec2( pHip, 0.0 ) + pplTurn( pP.yz - vec2( ${HIP}, 0.0 ), leg.x );
      pN.yz = pplTurn( pN.yz, leg.x );
    } else if ( pType < 2.5 ) {
      pP.yz = knee + pplTurn( pP.yz - vec2( ${KNEE}, 0.0 ), leg.y );
      pN.yz = pplTurn( pN.yz, leg.y );
    } else {
      vec2 ankle = knee + ${SHIN} * vec2( - cos( leg.y ), sin( leg.y ) );
      pP.yz = ankle + pplTurn( pP.yz - vec2( ${ANKLE}, 0.0 ), - foot.z );
      pN.yz = pplTurn( pN.yz, - foot.z );
    }
    pP.x += pSway * smoothstep( ${ANKLE}, ${HIP}, position.y );
  } else {
    float pRef = position.y;
    float pTw = pW;
    if ( pType > 3.5 && pType < 5.5 ) {
      float carry = pSide < 0.0 ? pplBit( pFlags, 2.0 ) : 0.0;
      float sw = - pSide * pCg * 0.42 * iLookD.y * pPose * ( 1.0 - 0.7 * carry );
      float el = 0.14 + ( 0.3 * pPose + 0.7 * max( sw, 0.0 ) ) * ( 1.0 - carry );
      vec2 sh = vec2( ${SHOULDER}, 0.0 );
      if ( pType < 4.5 ) {
        pP.yz = sh + pplTurn( pP.yz - sh, sw );
        pN.yz = pplTurn( pN.yz, sw );
      } else {
        vec2 elbow = sh + pplTurn( vec2( - ${UPPER}, 0.0 ), sw );
        pP.yz = elbow + pplTurn( pP.yz - vec2( ${ELBOW}, 0.0 ), sw + el );
        pN.yz = pplTurn( pN.yz, sw + el );
      }
      pRef = ${SHOULDER};
      pTw = 1.0;
    } else if ( pType > 5.5 && pType < 6.5 ) {
      pP.y -= iLookD.x * 0.26 * pW;
      pP.z -= iLookD.x * 0.035 * pW;
      float look = iLookD.w * ( 1.0 - pPose );
      pP.xz = pplTurn( pP.xz, look );
      pN.xz = pplTurn( pN.xz, look );
      pTw = 0.25;
    } else if ( pType > 6.5 ) {
      float full = 0.6 * iLookC.z;
      float drop = pW > 0.75 ? full : pW > 0.25 ? min( full, 0.115 ) : 0.0;
      float hy = ${BELT} - drop;
      float k = smoothstep( 0.0, 0.11, drop );
      float fl = max( drop - 0.11, 0.0 );
      pP.x *= 1.0 + 0.18 * k + 0.35 * fl;
      pP.z *= 1.0 + 0.19 * k + 0.9 * fl;
      pP.y = hy;
      float aL = pplLeg( pplFoot( pGait, pPose, pStride, pSlope, pStand ), pHip ).x;
      float aR = pplLeg( pplFoot( pGait + 3.14159265, pPose, pStride, pSlope, - pStand ), pHip ).x;
      float follow = mix( aR, aL, clamp( position.x * 10.0, - 1.0, 1.0 ) * 0.5 + 0.5 ) * smoothstep( 0.0, 0.3, ${HIP} - hy ) * 0.85;
      pP.yz = vec2( ${HIP}, 0.0 ) + pplTurn( pP.yz - vec2( ${HIP}, 0.0 ), follow );
      pRef = 0.0;
      pTw = 0.0;
    }
    float tw = 0.09 * pCg * pPose * pTw;
    pP.xz = pplTurn( pP.xz, tw );
    pN.xz = pplTurn( pN.xz, tw );
    pP.z += ( 0.05 + 0.07 * clamp( pSlope * 1.732, 0.0, 1.0 ) ) * pPose * max( pRef - 0.95, 0.0 );
    pP.y += pHip - ${HIP};
    pP.x += pSway;
  }
  pP *= pTall;
  pP.xz = pplTurn( pP.xz, iPos.w );
  pN.xz = pplTurn( pN.xz, iPos.w );
  transformed = pP + iPos.xyz;
  vPplN = pN;
  float pk = iLookA.x;
  if ( pSlot > 8.5 ) pk = mix( iLookA.y, iLookA.z, pplBit( pFlags, 5.0 ) );
  else if ( pSlot > 7.5 ) pk = mix( iLookA.y, iLookA.x, pplBit( pFlags, 6.0 ) );
  else if ( pSlot > 6.5 ) pk = iLookB.w;
  else if ( pSlot > 5.5 ) pk = iLookB.z;
  else if ( pSlot > 4.5 ) pk = iLookB.y;
  else if ( pSlot > 3.5 ) pk = iLookB.x;
  else if ( pSlot > 2.5 ) pk = iLookA.w;
  else if ( pSlot > 1.5 ) pk = iLookA.z;
  else if ( pSlot > 0.5 ) pk = iLookA.y;
  vPplA = pplColor( pk ) * 0.31830989;
  vPplE = iLightE.rgb;
  vPplD = vec4( iLightD.xyz, ( 1.0 - iLightE.w ) * 0.25 );
  vPplW = iAnim.zw;
  vPplH = aShade;
}
`;

const fragmentPars = `
varying vec3 vPplN;
varying vec3 vPplA;
varying vec3 vPplE;
varying vec4 vPplD;
varying vec2 vPplW;
varying float vPplH;
`;

const surface = `
{
  vec3 pn = normalize( vPplN );
  float pd = max( dot( pn, vPplD.xyz ), 0.0 ) + vPplD.w;
  vec3 pe = vPplW.x * ( vec3( 0.26, 0.10, 0.02 ) + vec3( 0.25, 0.10, 0.016 ) * pn.y ) + vPplW.y * ( vec3( 0.39, 0.53, 0.67 ) + vec3( 0.27, 0.35, 0.43 ) * pn.y );
  vec3 pb = vPplE * ( 0.5 - 0.5 * pn.y ) * ( vPplW.x * 0.1 + vPplW.y * 0.26 );
  float pg = vPplH * ( 0.8 + 0.2 * abs( dot( pn, normalize( cameraPosition - vWPos ) ) ) );
  diffuseColor.rgb = vPplA * ( vPplE * pd * ( 0.5 + 0.5 * pg ) + ( pb + pe ) * pg );
}
`;

export const peopleShader = { vertexPars, vertex, fragmentPars, surface };
