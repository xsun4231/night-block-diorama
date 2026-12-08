import * as THREE from 'three';
import { CLIP } from './clip.js';
import { voidCutGLSL, voidIndex } from './voids.js';
import { hashString } from './rng.js';

function zlPars(i, max) {
  return `
#define ZL_MAX${i} ${max}
uniform int uZLCount${i};
uniform vec4 uZLPos${i}[ ZL_MAX${i} ];
uniform vec4 uZLCol${i}[ ZL_MAX${i} ];
uniform vec4 uZLDir${i}[ ZL_MAX${i} ];
`;
}

const ZL_HEAD = `
{
  float zlEss = max( material.dfg.x + material.dfg.y, 1e-4 );
  material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / zlEss - 1.0 );
}
`;

function zlLoop(i) {
  return `
{
  for ( int zi = 0; zi < ZL_MAX${i}; zi ++ ) {
    if ( zi >= uZLCount${i} ) break;
    vec4 zlP = uZLPos${i}[ zi ];
    vec3 zlV = zlP.xyz - geometryPosition;
    float zlD2 = dot( zlV, zlV );
    if ( zlD2 < zlP.w * zlP.w ) {
      float zlD = sqrt( zlD2 );
      vec3 zlL = zlV / max( zlD, 1e-4 );
      float zlA = getDistanceAttenuation( zlD, zlP.w, 2.0 );
      vec4 zlS = uZLDir${i}[ zi ];
      if ( zlS.w > - 1.5 ) zlA *= getSpotAttenuation( zlS.w, uZLCol${i}[ zi ].w, dot( zlL, - zlS.xyz ) );
      if ( zlA > 0.0 ) {
        directLight.color = uZLCol${i}[ zi ].rgb * zlA;
        directLight.direction = zlL;
        directLight.visible = true;
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }
    }
  }
}
`;
}

const WPOS_VERTEX = `
  vec4 zlW = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
  zlW = instanceMatrix * zlW;
  #endif
  vWPos = ( modelMatrix * zlW ).xyz;
`;

const CUT_FRAGMENT = `
  {
    float cutD = sdVoidCut( vWPos );
    if ( cutD < - ( 0.012 + 1.5 * fwidth( cutD ) ) ) discard;
  }
`;

const CAP_FRAGMENT = '  if ( ! gl_FrontFacing ) gl_FragColor.rgb = uCapColor;\n';

function toColor(c, fallback) {
  if (c === undefined || c === null) return new THREE.Color(fallback);
  return c.isColor ? c.clone() : new THREE.Color(c);
}

function hooksKey(h) {
  if (!h) return '';
  return String(hashString([h.vertexPars, h.vertexNormal, h.vertex, h.fragmentPars, h.surface, h.final].map((s) => s || '').join('\u0001')));
}

function noClone() {
  throw new Error('ctx.mat materials cannot be cloned: call the factory again');
}

export function createMaterials({ lights, env, quality }) {
  const msaa = quality.msaa > 0;
  const hardEdgeWarned = new Set();

  function clipped(material, opts = {}) {
    if (opts.clip === false) return material;
    material.clippingPlanes = CLIP;
    let a2c = msaa && !material.transparent && opts.a2c !== false;
    if (a2c && opts.a2c === undefined && material.isShaderMaterial && !String(material.fragmentShader).includes('diffuseColor')) {
      a2c = false;
      const id = hashString(String(material.fragmentShader));
      if (!hardEdgeWarned.has(id)) {
        hardEdgeWarned.add(id);
        console.warn(`mat.clipped: the fragment shader of ShaderMaterial "${material.name}" has no diffuseColor, so its cut edge stays hard (alpha-to-coverage off). For the anti-aliased edge declare "vec4 diffuseColor = vec4( rgb, 1.0 );" before #include <clipping_planes_fragment> and write diffuseColor to gl_FragColor after it; pass { a2c: false } to keep the hard edge without this message.`);
      }
    }
    material.alphaToCoverage = a2c;
    return material;
  }

  function std(zone, o = {}) {
    const zones = Array.isArray(zone) ? zone : [zone];
    const sets = zones.map((z) => {
      if (!lights.sets[z]) throw new Error(`mat.std: unknown zone ${z} (zones: ${Object.keys(lights.sets).join(', ')})`);
      return lights.sets[z];
    });
    const hooks = o.shader || null;
    const capped = o.capped !== undefined && o.capped !== false;
    const cut = o.cut === undefined || o.cut === null || o.cut === false ? null : o.cut;
    const cutIndex = cut === null || cut === true ? -1 : voidIndex(cut);
    const transparent = !!o.transparent;
    const m = new THREE.MeshStandardMaterial({
      color: toColor(o.color, o.vertexColors ? 0xffffff : 0x808080),
      roughness: o.roughness === undefined ? 0.85 : o.roughness,
      metalness: o.metalness === undefined ? 0 : o.metalness,
      emissive: toColor(o.emissive, 0x000000),
      emissiveIntensity: o.emissiveIntensity === undefined ? 1 : o.emissiveIntensity,
      map: o.map || null,
      emissiveMap: o.emissiveMap || null,
      roughnessMap: o.roughnessMap || null,
      normalMap: o.normalMap || null,
      vertexColors: !!o.vertexColors,
      flatShading: !!o.flatShading,
      side: capped ? THREE.DoubleSide : o.side === undefined ? THREE.FrontSide : o.side,
      transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      depthWrite: o.depthWrite === undefined ? !transparent : o.depthWrite,
    });
    if (o.polygonOffset) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = -o.polygonOffset;
      m.polygonOffsetUnits = -o.polygonOffset;
    }
    m.envMap = env.map(zones[0]);
    m.envMapIntensity = o.envIntensity === undefined ? env.intensity(zones[0]) : o.envIntensity;
    clipped(m, o);
    const capColor = capped ? toColor(o.capped === true ? 0x0b0c0e : o.capped, 0x0b0c0e) : null;
    const key = ['std', zones.join('+'), capped ? 1 : 0, cut === null ? 0 : 1, hooksKey(hooks)].join('|');
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (shader) => {
      const h = hooks || {};
      let vs = shader.vertexShader;
      let fs = shader.fragmentShader;
      vs = vs.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;\n${h.vertexPars || ''}`);
      if (h.vertexNormal) vs = vs.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${h.vertexNormal}`);
      if (h.vertex) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>\n${h.vertex}`);
      vs = vs.replace('#include <project_vertex>', `#include <project_vertex>\n${WPOS_VERTEX}  vWNrm = inverseTransformDirection( transformedNormal, viewMatrix );\n`);
      let pars = 'varying vec3 vWPos;\nvarying vec3 vWNrm;\n';
      sets.forEach((set, i) => {
        pars += zlPars(i, set.max);
      });
      if (capped) pars += 'uniform vec3 uCapColor;\n';
      if (cut !== null) pars += voidCutGLSL();
      pars += h.fragmentPars || '';
      fs = fs.replace('#include <common>', `#include <common>\n${pars}`);
      if (cut !== null) fs = fs.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${CUT_FRAGMENT}`);
      if (h.surface) fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${h.surface}`);
      if (sets.length > 0) fs = fs.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${ZL_HEAD}${sets.map((set, i) => zlLoop(i)).join('')}`);
      let tail = '';
      if (capped) tail += CAP_FRAGMENT;
      if (h.final) tail += h.final;
      if (tail) fs = fs.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${tail}`);
      shader.vertexShader = vs;
      shader.fragmentShader = fs;
      sets.forEach((set, i) => {
        shader.uniforms[`uZLCount${i}`] = set.uniforms.uZLCount;
        shader.uniforms[`uZLPos${i}`] = set.uniforms.uZLPos;
        shader.uniforms[`uZLCol${i}`] = set.uniforms.uZLCol;
        shader.uniforms[`uZLDir${i}`] = set.uniforms.uZLDir;
      });
      if (capped) shader.uniforms.uCapColor = { value: capColor };
      if (cut !== null) shader.uniforms.uCutSelf = { value: cutIndex };
      if (h.uniforms) Object.assign(shader.uniforms, h.uniforms);
    };
    m.clone = noClone;
    m.userData.zone = zones[0];
    return m;
  }

  function basic(o, flags) {
    const hooks = o.shader || null;
    const capped = o.capped !== undefined && o.capped !== false;
    const transparent = !!(o.transparent || flags.additive || flags.blob);
    const m = new THREE.MeshBasicMaterial({
      color: toColor(o.color, 0xffffff).multiplyScalar(o.intensity === undefined ? 1 : o.intensity),
      map: o.map || null,
      alphaMap: o.alphaMap || null,
      vertexColors: !!o.vertexColors,
      side: capped ? THREE.DoubleSide : o.side === undefined ? THREE.FrontSide : o.side,
      transparent,
      opacity: o.opacity === undefined ? 1 : o.opacity,
      depthWrite: o.depthWrite === undefined ? !transparent : o.depthWrite,
      depthTest: o.depthTest === undefined ? true : o.depthTest,
      fog: false,
    });
    if (flags.additive) {
      m.blending = THREE.CustomBlending;
      m.blendEquation = THREE.AddEquation;
      m.blendSrc = THREE.SrcAlphaFactor;
      m.blendDst = THREE.OneFactor;
      m.blendSrcAlpha = THREE.ZeroFactor;
      m.blendDstAlpha = THREE.OneFactor;
    }
    m.toneMapped = false;
    if (o.polygonOffset) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = -o.polygonOffset;
      m.polygonOffsetUnits = -o.polygonOffset;
    } else if (flags.glow || flags.additive) {
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -2;
      m.onBeforeRender = (renderer, scene, camera) => {
        m.polygonOffset = camera.layers.mask === 2;
      };
    }
    clipped(m, o);
    const capColor = capped ? toColor(o.capped === true ? 0x0b0c0e : o.capped, 0x0b0c0e) : null;
    const key = ['basic', flags.additive ? 1 : 0, capped ? 1 : 0, hooksKey(hooks)].join('|');
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (shader) => {
      const h = hooks || {};
      let vs = shader.vertexShader;
      let fs = shader.fragmentShader;
      vs = vs.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${h.vertexPars || ''}`);
      if (h.vertex) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>\n${h.vertex}`);
      vs = vs.replace('#include <project_vertex>', `#include <project_vertex>\n${WPOS_VERTEX}`);
      fs = fs.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${capped ? 'uniform vec3 uCapColor;\n' : ''}${h.fragmentPars || ''}`);
      if (h.surface) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>\n${h.surface}`);
      let tail = '';
      if (capped) tail += CAP_FRAGMENT;
      if (h.final) tail += h.final;
      if (tail) fs = fs.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${tail}`);
      shader.vertexShader = vs;
      shader.fragmentShader = fs;
      if (capped) shader.uniforms.uCapColor = { value: capColor };
      if (h.uniforms) Object.assign(shader.uniforms, h.uniforms);
    };
    m.clone = noClone;
    return m;
  }

  function glow(o = {}) {
    const m = basic(o, { glow: true });
    m.userData.glow = true;
    return m;
  }

  function unlit(o = {}) {
    return basic(o, {});
  }

  function additive(o = {}) {
    const m = basic(o, { additive: true });
    m.userData.glow = o.glow !== false;
    return m;
  }

  function glass(zone, o = {}) {
    return std(zone, {
      color: 0xbfd6e0,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...o,
    });
  }

  function blob(o = {}) {
    const strength = o.opacity === undefined ? 0.55 : o.opacity;
    return basic({
      color: 0x000000,
      transparent: true,
      depthWrite: false,
      polygonOffset: 2,
      ...o,
      opacity: 1,
      shader: {
        vertexPars: 'varying vec2 vBlobUv;',
        vertex: 'vBlobUv = uv;',
        fragmentPars: 'varying vec2 vBlobUv;',
        final: `  { vec2 bq = vBlobUv * 2.0 - 1.0; float bf = 1.0 - smoothstep( 0.25, 1.0, length( bq ) ); gl_FragColor.a *= bf * ${strength.toFixed(3)}; }\n`,
      },
    }, { blob: true });
  }

  return { std, glow, unlit, additive, glass, blob, clipped };
}
