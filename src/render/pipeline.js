import * as THREE from 'three';

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

const TAPS13 = `
vec3 tapA = S( vUv + t * vec2( -2.0,  2.0 ) );
vec3 tapB = S( vUv + t * vec2(  0.0,  2.0 ) );
vec3 tapC = S( vUv + t * vec2(  2.0,  2.0 ) );
vec3 tapD = S( vUv + t * vec2( -2.0,  0.0 ) );
vec3 tapE = S( vUv );
vec3 tapF = S( vUv + t * vec2(  2.0,  0.0 ) );
vec3 tapG = S( vUv + t * vec2( -2.0, -2.0 ) );
vec3 tapH = S( vUv + t * vec2(  0.0, -2.0 ) );
vec3 tapI = S( vUv + t * vec2(  2.0, -2.0 ) );
vec3 tapJ = S( vUv + t * vec2( -1.0,  1.0 ) );
vec3 tapK = S( vUv + t * vec2(  1.0,  1.0 ) );
vec3 tapL = S( vUv + t * vec2( -1.0, -1.0 ) );
vec3 tapM = S( vUv + t * vec2(  1.0, -1.0 ) );
`;

const PREFILTER = `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
uniform float uKnee;
uniform float uClamp;
varying vec2 vUv;
vec3 S( vec2 uv ) {
  vec3 c = min( max( texture2D( tSrc, uv ).rgb, vec3( 0.0 ) ), vec3( uClamp ) );
  float br = max( c.r, max( c.g, c.b ) );
  float soft = clamp( br - uThreshold + uKnee, 0.0, 2.0 * uKnee );
  soft = soft * soft / ( 4.0 * uKnee + 1e-5 );
  return c * ( max( soft, br - uThreshold ) / max( br, 1e-5 ) );
}
float karis( vec3 c ) {
  return 1.0 / ( 1.0 + dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) );
}
void main() {
  vec2 t = uTexel;
  ${TAPS13}
  vec3 g0 = ( tapJ + tapK + tapL + tapM ) * 0.25;
  vec3 g1 = ( tapA + tapB + tapD + tapE ) * 0.25;
  vec3 g2 = ( tapB + tapC + tapE + tapF ) * 0.25;
  vec3 g3 = ( tapD + tapE + tapG + tapH ) * 0.25;
  vec3 g4 = ( tapE + tapF + tapH + tapI ) * 0.25;
  float w0 = karis( g0 ) * 0.5;
  float w1 = karis( g1 ) * 0.125;
  float w2 = karis( g2 ) * 0.125;
  float w3 = karis( g3 ) * 0.125;
  float w4 = karis( g4 ) * 0.125;
  gl_FragColor = vec4( ( g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4 ) / ( w0 + w1 + w2 + w3 + w4 ), 1.0 );
}
`;

const DOWN = `
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 S( vec2 uv ) {
  return texture2D( tSrc, uv ).rgb;
}
void main() {
  vec2 t = uTexel;
  ${TAPS13}
  vec3 c = tapE * 0.125 + ( tapA + tapC + tapG + tapI ) * 0.03125 + ( tapB + tapD + tapF + tapH ) * 0.0625 + ( tapJ + tapK + tapL + tapM ) * 0.125;
  gl_FragColor = vec4( c, 1.0 );
}
`;

const UP = `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uMix;
varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec3 c = texture2D( tSrc, vUv ).rgb * 4.0;
  c += ( texture2D( tSrc, vUv + t * vec2( -1.0, 0.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( 1.0, 0.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( 0.0, -1.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( 0.0, 1.0 ) ).rgb ) * 2.0;
  c += texture2D( tSrc, vUv + t * vec2( -1.0, -1.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( 1.0, -1.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( -1.0, 1.0 ) ).rgb + texture2D( tSrc, vUv + t * vec2( 1.0, 1.0 ) ).rgb;
  gl_FragColor = vec4( c / 16.0, uMix );
}
`;

const COC = `
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uNear;
uniform float uFar;
uniform float uFocus;
uniform float uRange;
uniform float uScale;
uniform float uMaxCoc;
varying vec2 vUv;
float viewDist( float d ) {
  return ( uNear * uFar ) / ( uFar - d * ( uFar - uNear ) );
}
float cocOf( vec2 uv ) {
  float z = viewDist( texture2D( tDepth, uv ).x );
  float c = clamp( ( abs( z - uFocus ) - uRange ) * uScale, 0.0, uMaxCoc );
  return z < uFocus ? - c : c;
}
void main() {
  float coc = cocOf( vUv );
  for ( int j = -1; j <= 1; j ++ ) {
    for ( int i = -1; i <= 1; i ++ ) {
      if ( i == 0 && j == 0 ) continue;
      float c = cocOf( vUv + vec2( float( i ), float( j ) ) * uTexel );
      if ( abs( c ) < abs( coc ) ) coc = c;
    }
  }
  gl_FragColor = vec4( coc, 0.0, 0.0, 1.0 );
}
`;

const DOF = `
uniform sampler2D tColor;
uniform sampler2D tCoc;
uniform vec2 uTexel;
uniform float uMaxCoc;
varying vec2 vUv;
void main() {
  vec4 acc = texture2D( tColor, vUv );
  float s0 = texture2D( tCoc, vUv ).x;
  float coc0 = abs( s0 );
  float tot = 1.0;
  float stepK = uMaxCoc * uMaxCoc / ( 2.0 * float( DOF_TAPS ) );
  float radius = max( 0.6, sqrt( stepK ) );
  float ang = 0.0;
  for ( int i = 0; i < DOF_TAPS; i ++ ) {
    vec2 tc = ( floor( gl_FragCoord.xy + vec2( cos( ang ), sin( ang ) ) * radius ) + 0.5 ) * uTexel;
    vec4 cs = texture2D( tColor, tc );
    float sS = texture2D( tCoc, tc ).x;
    float cocS = abs( sS );
    if ( sS > s0 ) cocS = min( cocS, coc0 * 2.0 );
    float m = smoothstep( radius - 0.5, radius + 0.5, cocS );
    acc += mix( acc / tot, cs, m );
    tot += 1.0;
    radius += stepK / radius;
    ang += 2.39996323;
  }
  gl_FragColor = acc / tot;
}
`;

const FINAL = `
#include <tonemapping_pars_fragment>
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tGlow;
uniform sampler2D tDepth;
uniform float uBloom;
uniform float uVignette;
uniform float uAspect;
uniform float uTime;
uniform float uNear;
uniform float uFar;
uniform int uView;
uniform vec3 uBgInner;
uniform vec3 uBgOuter;
varying vec2 vUv;
float hash12( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}
vec3 oetf( vec3 c ) {
  return mix( pow( c, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), c * 12.92, vec3( lessThanEqual( c, vec3( 0.0031308 ) ) ) );
}
void main() {
  vec4 s = texture2D( tScene, vUv );
  vec2 q = ( vUv - 0.5 ) * vec2( uAspect, 1.0 );
  float r = length( q );
  vec3 bg = mix( uBgInner, uBgOuter, smoothstep( 0.05, 0.95, r ) );
  vec3 col = s.rgb + bg * ( 1.0 - clamp( s.a, 0.0, 1.0 ) );
  vec3 bloom = texture2D( tBloom, vUv ).rgb;
  col += bloom * uBloom;
  if ( uView == 2 ) col = texture2D( tGlow, vUv ).rgb;
  if ( uView == 3 ) col = bloom;
  if ( uView == 4 ) {
    float d = texture2D( tDepth, vUv ).x;
    float z = ( uNear * uFar ) / ( uFar - d * ( uFar - uNear ) );
    col = vec3( 1.0 - clamp( ( z - uNear ) / ( uFar - uNear ) * 3.0, 0.0, 1.0 ) );
  }
  col *= 1.0 - uVignette * smoothstep( 0.35, 1.05, r );
  col = ACESFilmicToneMapping( max( col, vec3( 0.0 ) ) );
  col = oetf( clamp( col, 0.0, 1.0 ) );
  col += ( hash12( gl_FragCoord.xy + fract( uTime ) * 61.0 ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( col, 1.0 );
}
`;

function fsMaterial(fragmentShader, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
}

export function createPipeline(renderer, quality) {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(tri, null);
  quad.frustumCulled = false;
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const depthTex = new THREE.DepthTexture(4, 4);
  depthTex.format = THREE.DepthStencilFormat;
  depthTex.type = THREE.UnsignedInt248Type;
  depthTex.minFilter = THREE.NearestFilter;
  depthTex.magFilter = THREE.NearestFilter;

  const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: quality.msaa, depthBuffer: true, stencilBuffer: true, depthTexture: depthTex, resolveStencilBuffer: false });
  const rtGlow = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 0, depthBuffer: true, stencilBuffer: true, depthTexture: depthTex });
  const rtCoc = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RedFormat, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false });
  const rtDof = new THREE.WebGLRenderTarget(4, 4, { ...hdr, depthBuffer: false });
  const mips = [];
  for (let i = 0; i < quality.bloomLevels; i++) mips.push(new THREE.WebGLRenderTarget(2, 2, { ...hdr, depthBuffer: false }));

  const fx = { bloom: true, dof: true, view: 0 };
  const params = {
    exposure: 1.0,
    bloomStrength: 0.85,
    bloomThreshold: 0.75,
    bloomKnee: 0.6,
    bloomSpread: 0.62,
    dofRange: 0.16,
    dofScale: 31,
    dofMax: 6.5,
    vignette: 0.32,
    glowBias: 0.02,
    bgInner: new THREE.Color().setRGB(0.0105, 0.0135, 0.021),
    bgOuter: new THREE.Color().setRGB(0.0018, 0.0024, 0.004),
  };

  const mPre = fsMaterial(PREFILTER, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 }, uKnee: { value: 0 }, uClamp: { value: 60 } });
  const mDown = fsMaterial(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const mUp = fsMaterial(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.6 } }, {
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.ZeroFactor,
  });
  const mCoc = fsMaterial(COC, {
    tDepth: { value: depthTex },
    uTexel: { value: new THREE.Vector2() },
    uNear: { value: 1 },
    uFar: { value: 100 },
    uFocus: { value: 100 },
    uRange: { value: 10 },
    uScale: { value: 0.1 },
    uMaxCoc: { value: 6 },
  });
  const mDof = fsMaterial(DOF, {
    tColor: { value: null },
    tCoc: { value: rtCoc.texture },
    uTexel: { value: new THREE.Vector2() },
    uMaxCoc: { value: 6 },
  }, { defines: { DOF_TAPS: quality.dofTaps } });
  const mFinal = fsMaterial(FINAL, {
    tScene: { value: null },
    tBloom: { value: null },
    tGlow: { value: rtGlow.texture },
    tDepth: { value: depthTex },
    toneMappingExposure: { value: 1 },
    uBloom: { value: 1 },
    uVignette: { value: 0.3 },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uNear: { value: 1 },
    uFar: { value: 100 },
    uView: { value: 0 },
    uBgInner: { value: params.bgInner },
    uBgOuter: { value: params.bgOuter },
  }, { defines: { ACES_FILMIC_TONE_MAPPING: '' } });

  let width = 4;
  let height = 4;
  const info = { calls: 0, triangles: 0 };

  function pass(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quad, quadCam);
  }

  function setSize(w, h) {
    width = Math.max(4, Math.floor(w));
    height = Math.max(4, Math.floor(h));
    rtScene.setSize(width, height);
    rtGlow.setSize(width, height);
    rtCoc.setSize(width, height);
    rtDof.setSize(width, height);
    let mw = width;
    let mh = height;
    for (const m of mips) {
      mw = Math.max(2, Math.floor(mw / 2));
      mh = Math.max(2, Math.floor(mh / 2));
      m.setSize(mw, mh);
    }
  }

  function render(scene, camera, frame) {
    const focus = Math.max(1, frame.focus);
    renderer.info.reset();
    renderer.setRenderTarget(rtScene);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    camera.layers.set(0);
    renderer.render(scene, camera);
    info.calls = renderer.info.render.calls;
    info.triangles = renderer.info.render.triangles;

    renderer.setRenderTarget(rtGlow);
    renderer.clear(true, false, false);
    if (fx.bloom) {
      const e = camera.projectionMatrix.elements;
      const keep = e[10];
      e[10] = keep + (2 * camera.near * params.glowBias) / (focus * focus);
      camera.layers.set(1);
      renderer.render(scene, camera);
      camera.layers.set(0);
      e[10] = keep;

      mPre.uniforms.tSrc.value = rtGlow.texture;
      mPre.uniforms.uTexel.value.set(1 / width, 1 / height);
      mPre.uniforms.uThreshold.value = params.bloomThreshold;
      mPre.uniforms.uKnee.value = params.bloomKnee;
      pass(mPre, mips[0]);
      for (let i = 1; i < mips.length; i++) {
        mDown.uniforms.tSrc.value = mips[i - 1].texture;
        mDown.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height);
        pass(mDown, mips[i]);
      }
      mUp.uniforms.uMix.value = params.bloomSpread;
      for (let i = mips.length - 2; i >= 0; i--) {
        mUp.uniforms.tSrc.value = mips[i + 1].texture;
        mUp.uniforms.uTexel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height);
        pass(mUp, mips[i]);
      }
    }

    let sceneTex = rtScene.texture;
    if (fx.dof) {
      const s = height / 1080;
      const maxCoc = Math.max(1.5, params.dofMax * s);
      mCoc.uniforms.uTexel.value.set(1 / width, 1 / height);
      mCoc.uniforms.uNear.value = camera.near;
      mCoc.uniforms.uFar.value = camera.far;
      mCoc.uniforms.uFocus.value = focus;
      mCoc.uniforms.uRange.value = params.dofRange * focus;
      mCoc.uniforms.uScale.value = (params.dofScale / focus) * s;
      mCoc.uniforms.uMaxCoc.value = maxCoc;
      pass(mCoc, rtCoc);
      mDof.uniforms.tColor.value = rtScene.texture;
      mDof.uniforms.uTexel.value.set(1 / width, 1 / height);
      mDof.uniforms.uMaxCoc.value = maxCoc;
      pass(mDof, rtDof);
      sceneTex = rtDof.texture;
    }

    mFinal.uniforms.tScene.value = sceneTex;
    mFinal.uniforms.tBloom.value = mips[0].texture;
    mFinal.uniforms.toneMappingExposure.value = params.exposure;
    mFinal.uniforms.uBloom.value = fx.bloom ? params.bloomStrength : 0;
    mFinal.uniforms.uVignette.value = params.vignette;
    mFinal.uniforms.uAspect.value = width / height;
    mFinal.uniforms.uTime.value = frame.time || 0;
    mFinal.uniforms.uNear.value = camera.near;
    mFinal.uniforms.uFar.value = camera.far;
    mFinal.uniforms.uView.value = fx.view;
    pass(mFinal, null);
  }

  return { render, setSize, fx, params, info, targets: { rtScene, rtGlow, rtCoc, rtDof, mips, depthTex } };
}
