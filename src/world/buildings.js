import { Group, Mesh } from 'three';
import { DOORS } from '../config.js';
import { createArt, createAtlas } from './buildingsArt.js';
import { createKit, vestibule } from './buildingsKit.js';
import { buildLots } from './buildingsLots.js';

const WALL_SHADER = {
  vertexPars: 'varying vec2 vBk;',
  vertex: 'vBk = uv;',
  fragmentPars: `
varying vec2 vBk;
float bkHash( vec2 p ) {
  vec3 q = fract( vec3( p.xyx ) * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float bkNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( bkHash( i ), bkHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( bkHash( i + vec2( 0.0, 1.0 ) ), bkHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
float bkJoint( float x, float period, float width, float fw ) {
  float d = abs( fract( x / period + 0.5 ) - 0.5 ) * period;
  float line = 1.0 - smoothstep( width * 0.5 - fw, width * 0.5 + fw, d );
  return mix( line, width / period, smoothstep( period * 0.25, period * 0.7, fw ) );
}
`,
  surface: `
{
  float bkId = floor( vBk.x + 0.5 );
  float bkP = step( 0.5, vBk.y );
  float bkUp = step( 0.6, abs( vWNrm.y ) );
  vec2 bkQ = bkUp > 0.5 ? vWPos.xz : vec2( abs( vWNrm.x ) > abs( vWNrm.z ) ? vWPos.z : vWPos.x, vWPos.y );
  float bkF = max( max( fwidth( bkQ.x ), fwidth( bkQ.y ) ), 0.0002 );
  float bkFy = max( bkF, fwidth( vWPos.y ) );
  float bkBlot = bkNoise( bkQ * 0.55 + bkId * 7.3 );
  float bkNear = 1.0 - smoothstep( 0.02, 0.12, bkF );
  float bkTone = 1.0;
  float bkRough = roughnessFactor;
  float bkMetal = 0.0;
  if ( bkId < 0.5 ) {
    float streak = bkNoise( vec2( bkQ.x * 2.6, bkQ.y * 0.22 ) );
    bkTone = 0.8 + 0.28 * bkBlot - 0.16 * streak * ( 1.0 - bkUp ) + ( bkNoise( bkQ * 11.0 ) - 0.5 ) * 0.14 * bkNear;
  } else if ( bkId < 1.5 ) {
    float row = floor( bkQ.y / 0.08 );
    float ux = bkQ.x / 0.24 + 0.5 * mod( row, 2.0 );
    float fade = 1.0 - smoothstep( 0.03, 0.09, bkF );
    float tint = mix( 1.0, 0.7 + 0.6 * bkHash( vec2( floor( ux ), row ) ), fade );
    float joint = max( bkJoint( ux * 0.24, 0.24, 0.012, bkF ), bkJoint( bkQ.y, 0.08, 0.012, bkF ) );
    bkTone = tint * mix( 1.0, 0.6, joint ) * ( 0.84 + 0.32 * bkBlot );
    bkRough = 0.92;
  } else if ( bkId < 2.5 ) {
    float sz = mix( 0.15, 0.3, bkP );
    float fade = 1.0 - smoothstep( sz * 0.3, sz * 0.9, bkF );
    float joint = max( bkJoint( bkQ.x, sz, 0.01, bkF ), bkJoint( bkQ.y, sz, 0.01, bkF ) );
    bkTone = mix( 1.0, 0.88 + 0.24 * bkHash( floor( bkQ / sz ) ), fade ) * mix( 1.0, 0.5, joint ) * ( 0.88 + 0.24 * bkBlot );
    bkRough = mix( 0.26, 0.85, joint );
  } else if ( bkId < 3.5 ) {
    float joint = max( bkJoint( bkQ.x, 1.5, 0.03, bkF ), bkJoint( bkQ.y, 0.9, 0.03, bkF ) );
    float stain = bkNoise( vec2( bkQ.x * 2.0, bkQ.y * 0.3 ) );
    bkTone = mix( 1.0, 0.45, joint ) * ( 0.78 + 0.26 * bkBlot + 0.14 * stain );
    bkRough = 0.86;
  } else if ( bkId < 4.5 ) {
    float ph = fract( bkQ.y / 0.085 );
    float prof = 0.5 + 0.5 * smoothstep( 0.0, 0.45, ph ) * ( 1.0 - smoothstep( 0.8, 1.0, ph ) );
    bkTone = mix( prof, 0.8, smoothstep( 0.02, 0.07, bkF ) ) * ( 0.82 + 0.34 * bkBlot );
    bkRough = 0.5;
    bkMetal = 0.4;
  } else if ( bkId < 5.5 ) {
    float rc = bkUp > 0.5 ? mix( vWPos.x, vWPos.z, bkP ) : bkQ.x;
    float ph = abs( fract( rc / 0.18 ) - 0.5 );
    float prof = 0.56 + 0.44 * smoothstep( 0.05, 0.4, ph );
    bkTone = mix( prof, 0.84, smoothstep( 0.04, 0.14, bkF ) ) * ( 0.84 + 0.3 * bkBlot );
    bkRough = 0.5;
    bkMetal = 0.4;
  } else if ( bkId < 6.5 ) {
    float sp = bkHash( floor( bkQ * 26.0 ) );
    float fade = 1.0 - smoothstep( 0.012, 0.05, bkF );
    bkTone = ( 0.78 + 0.42 * bkBlot ) * mix( 1.0, 0.66 + 0.68 * sp, fade );
    bkRough = 0.96;
  } else if ( bkId < 7.5 ) {
    float seam = bkJoint( mix( bkQ.x, bkQ.y, bkP ), 1.1, 0.06, bkF );
    float mend = smoothstep( 0.62, 0.7, bkNoise( bkQ * 0.9 + 4.0 ) );
    bkTone = ( 0.82 + 0.32 * bkBlot ) * mix( 1.0, 1.3, seam ) * mix( 1.0, 0.8, mend );
    bkRough = 0.62;
  } else if ( bkId < 8.5 ) {
    bkTone = 0.9 + 0.2 * bkBlot;
    bkRough = 0.07;
  } else if ( bkId < 9.5 ) {
    bkTone = 0.86 + 0.28 * bkBlot;
    bkRough = 0.42;
    bkMetal = 0.5;
  } else if ( bkId < 10.5 ) {
    float bw = bkUp > 0.5 ? mix( bkQ.x, bkQ.y, bkP ) : bkQ.x;
    float bl = bkUp > 0.5 ? mix( bkQ.y, bkQ.x, bkP ) : bkQ.y;
    float fade = 1.0 - smoothstep( 0.03, 0.1, bkF );
    float board = 0.78 + 0.44 * bkHash( vec2( floor( bw / 0.14 ), 3.0 ) );
    float grain = bkNoise( vec2( bw * 60.0, bl * 2.0 ) );
    bkTone = mix( 1.0, board, fade ) * mix( 1.0, 0.5, bkJoint( bw, 0.14, 0.012, bkF ) ) * ( 0.9 + 0.2 * grain * fade ) * ( 0.88 + 0.24 * bkBlot );
    bkRough = 0.8;
  } else {
    float along = mix( vWPos.z, vWPos.x, bkP );
    float course = vWPos.y / 0.1;
    float crow = floor( course );
    float ux = along / 0.22 + 0.5 * mod( crow, 2.0 );
    float fade = 1.0 - smoothstep( 0.03, 0.1, bkFy );
    float tile = ( 0.72 + 0.5 * bkHash( vec2( floor( ux ), crow ) ) ) * ( 0.6 + 0.5 * fract( course ) ) * mix( 1.0, 0.7, bkJoint( ux * 0.22, 0.22, 0.014, bkFy ) );
    bkTone = mix( 0.9, tile, fade ) * ( 0.84 + 0.32 * bkBlot );
    bkRough = 0.78;
  }
  float bkBase = mix( 1.0, mix( 0.58, 1.0, smoothstep( 0.1, 1.5, vWPos.y ) ), 1.0 - bkUp );
  float bkSky = smoothstep( 0.5, 0.7, vWNrm.y );
  float bkHigh = bkSky * smoothstep( 5.6, 9.0, vWPos.y );
  diffuseColor.rgb *= bkTone * bkBase;
  float bkDark = 1.0 - smoothstep( 0.06, 0.26, dot( diffuseColor.rgb, vec3( 0.3333 ) ) );
  diffuseColor.rgb *= 1.0 + bkDark * ( 0.5 * bkSky * smoothstep( 3.2, 3.9, vWPos.y ) + 1.2 * bkHigh );
  roughnessFactor = bkRough;
  metalnessFactor = bkMetal;
  float bkFill = mix( 0.3 + 0.55 * smoothstep( 3.0, 9.0, vWPos.y ), 1.0 + 0.8 * bkHigh, bkUp );
  totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.05, 0.07, 0.115 ) * bkFill;
}
`,
};

function emitShader(time) {
  return {
    uniforms: { uBkT: time },
    vertexPars: 'varying vec2 vBe;',
    vertex: 'vBe = uv;',
    fragmentPars: 'varying vec2 vBe;\nuniform float uBkT;\n',
    surface: `
{
  float beMode = floor( vBe.y + 0.5 );
  float beK = 1.0;
  if ( beMode > 0.5 && beMode < 1.5 ) beK = 0.2 + 0.8 * step( 0.5, fract( vBe.x - uBkT * 0.5 ) );
  else if ( beMode > 1.5 && beMode < 2.5 ) beK = 0.05 + 0.95 * pow( 0.5 + 0.5 * cos( 6.2831853 * ( uBkT / 3.0 - vBe.x ) ), 6.0 );
  else if ( beMode > 2.5 ) beK = 1.0 - 0.45 * step( 0.94, fract( sin( floor( uBkT * 9.0 ) * 12.9898 + vBe.x * 78.233 ) * 43758.5453 ) );
  diffuseColor.rgb *= beK;
}
`,
  };
}

const VEST_SHADER = {
  vertexPars: 'varying float vBv;',
  vertex: 'vBv = uv.x;',
  fragmentPars: 'varying float vBv;\n',
  surface: '  totalEmissiveRadiance *= vBv * vColor.rgb;\n',
};

export default async function buildings(ctx) {
  const { mat, palette } = ctx;
  const rng = ctx.rng('world/buildings');
  const atlas = createAtlas(ctx);
  const art = createArt(atlas, rng.fork('art'));
  const kits = { fl: createKit(ctx, art), br: createKit(ctx, art), bl: createKit(ctx, art) };
  const specs = buildLots(ctx, kits, art, rng.fork('lots'));
  const tex = atlas.texture();
  const time = { value: 0 };

  const wallMat = mat.std('street', { vertexColors: true, roughness: 0.88, shader: WALL_SHADER });
  const paintMat = mat.std('street', { map: tex, vertexColors: true, roughness: 0.8 });
  paintMat.alphaTest = 0.5;
  const glowMat = mat.glow({ map: tex, vertexColors: true });
  glowMat.alphaTest = 0.5;
  const emitMat = mat.glow({ vertexColors: true, shader: emitShader(time) });
  const poolMat = mat.additive({ map: tex, vertexColors: true, glow: false, polygonOffset: 2 });

  const group = new Group();
  group.name = 'buildings';
  let triangles = 0;
  let draws = 0;
  const put = (builder, material, name) => {
    if (builder.vertexCount === 0) return;
    const mesh = new Mesh(builder.build(), material);
    mesh.name = name;
    group.add(mesh);
    triangles += builder.vertexCount / 3;
    draws++;
  };
  for (const id of Object.keys(kits)) {
    const k = kits[id];
    put(k.lit, wallMat, `buildings-${id}-walls`);
    put(k.paint, paintMat, `buildings-${id}-paint`);
    put(k.glow, glowMat, `buildings-${id}-glow`);
    put(k.emit, emitMat, `buildings-${id}-emit`);
    put(k.pool, poolMat, `buildings-${id}-pool`);
  }

  const lining = palette.lin(0x9a958c);
  DOORS.forEach((door, i) => {
    const b = new ctx.geo.Builder();
    vestibule(b, door, i);
    const material = mat.std('street', {
      color: lining,
      vertexColors: true,
      roughness: 0.8,
      emissive: palette.TONE.shop,
      emissiveIntensity: 0.2 + 0.02 * ((i * 7) % 11),
      shader: VEST_SHADER,
    });
    put(b, material, `buildings-vestibule-${door.id}`);
  });

  for (const l of specs) {
    ctx.lights.add({ zone: 'street', position: [l.x, l.y, l.z], color: l.color, intensity: l.intensity, cutoff: l.cutoff, direction: [0, -1, 0], angle: 1.0, penumbra: 0.5, name: 'buildings' });
  }

  ctx.add(group, { freeze: true });

  return {
    frame(t) {
      time.value = ctx.timetable.mod(t, ctx.T);
    },
    stats() {
      return { draws, triangles, lights: specs.length, doors: DOORS.length };
    },
  };
}
