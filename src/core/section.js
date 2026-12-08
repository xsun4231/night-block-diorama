import * as THREE from 'three';
import { BLOCK, STREET } from '../config.js';
import { FACES } from './clip.js';
import { stencilSolidGeometry, voidGLSL } from './voids.js';

const CAP_VERT = `
varying vec3 vW;
void main() {
  vW = position;
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
}
`;

const CAP_FLAT = `
void main() {
  gl_FragColor = vec4( 0.045, 0.044, 0.043, 1.0 );
}
`;

function shaderErrors(gl, shader, type) {
  const log = (gl.getShaderInfoLog(shader) || '').trim();
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) && log === '') return '';
  const found = /ERROR: 0:(\d+)/.exec(log);
  if (!found) return log;
  const at = parseInt(found[1], 10);
  const lines = gl.getShaderSource(shader).split('\n');
  const near = [];
  for (let i = Math.max(at - 6, 0); i < Math.min(at + 6, lines.length); i++) near.push(`${i + 1 === at ? '>' : ' '} ${i + 1}: ${lines[i]}`);
  return `${type.toUpperCase()}\n\n${log}\n\n${near.join('\n')}`;
}

function capQuad(face) {
  const h = BLOCK.half;
  const yb = BLOCK.bottom;
  const yt = BLOCK.capTop;
  const a = face.at;
  let p;
  if (face.key === 'px') p = [a, yb, h, a, yb, -h, a, yt, -h, a, yt, h];
  else if (face.key === 'nx') p = [a, yb, -h, a, yb, h, a, yt, h, a, yt, -h];
  else if (face.key === 'pz') p = [-h, yb, a, h, yb, a, h, yt, a, -h, yt, a];
  else p = [h, yb, a, -h, yb, a, -h, yt, a, h, yt, a];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeBoundingSphere();
  return g;
}

export function createSection({ renderer, quality, art, record }) {
  renderer.state.buffers.stencil.setClear(128);
  const group = new THREE.Group();
  group.name = 'section';
  const solid = stencilSolidGeometry();
  const shared = { uTime: { value: 0 }, ...(art.uniforms || {}) };
  const fragmentShader = `
varying vec3 vW;
uniform vec3 uFaceNormal;
uniform float uTime;
${voidGLSL()}
${art.glsl}
void main() {
  gl_FragColor = vec4( sectionColor( vW, uFaceNormal ), 1.0 );
}
`;
  const fallbacks = [`
varying vec3 vW;
uniform vec3 uFaceNormal;
${voidGLSL()}
void main() {
  float along = abs( uFaceNormal.x ) > 0.5 ? vW.z : vW.x;
  float top = abs( along ) > ${STREET.roadHalf.toFixed(2)} ? ${STREET.curb.toFixed(2)} : 0.0;
  float dOut = min( top - vW.y, min( vW.y - ( ${BLOCK.bottom.toFixed(2)} ), ${BLOCK.half.toFixed(2)} - abs( along ) ) );
  float dv = sdVoids( vW );
  float edgeV = 1.0 - smoothstep( 0.035, 0.035 + fwidth( dv ) * 1.2 + 1e-4, dv );
  float edgeO = 1.0 - smoothstep( 0.05, 0.05 + fwidth( dOut ) * 1.2 + 1e-4, dOut );
  gl_FragColor = vec4( mix( vec3( 0.045, 0.044, 0.043 ), vec3( 0.62, 0.6, 0.55 ), max( edgeV, edgeO ) ), 1.0 );
}
`, CAP_FLAT];
  const items = FACES.map((face, i) => {
    const counter = (side, op) => {
      const m = new THREE.MeshBasicMaterial({
        side,
        colorWrite: false,
        depthWrite: false,
        depthTest: false,
        clippingPlanes: [face.plane],
        stencilWrite: true,
        stencilFunc: THREE.AlwaysStencilFunc,
        stencilFail: THREE.KeepStencilOp,
        stencilZFail: THREE.KeepStencilOp,
        stencilZPass: op,
      });
      m.alphaToCoverage = quality.msaa > 0;
      return m;
    };
    const back = new THREE.Mesh(solid, counter(THREE.BackSide, THREE.IncrementWrapStencilOp));
    const front = new THREE.Mesh(solid, counter(THREE.FrontSide, THREE.DecrementWrapStencilOp));
    const capMaterial = new THREE.ShaderMaterial({
      uniforms: { ...shared, uFaceNormal: { value: new THREE.Vector3(face.normal[0], face.normal[1], face.normal[2]) } },
      vertexShader: CAP_VERT,
      fragmentShader,
      stencilWrite: true,
      stencilRef: 128,
      stencilFunc: THREE.LessStencilFunc,
      stencilFail: THREE.ReplaceStencilOp,
      stencilZFail: THREE.ReplaceStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    const cap = new THREE.Mesh(capQuad(face), capMaterial);
    cap.onAfterRender = (r) => r.clearStencil();
    back.renderOrder = 100 + i * 3;
    front.renderOrder = 101 + i * 3;
    cap.renderOrder = 102 + i * 3;
    for (const o of [back, front, cap]) {
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      group.add(o);
    }
    return { face, back, front, cap };
  });

  let stage = 0;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const own = items.some((it) => {
      const current = renderer.properties.get(it.cap.material).currentProgram;
      return current && current.program === program;
    });
    const programLog = (gl.getProgramInfoLog(program) || '').trim();
    if (!own || stage > 0) {
      const info = (renderer.info.programs || []).find((p) => p.program === program) || {};
      console.error(`THREE.WebGLProgram: Shader Error ${gl.getError()} - VALIDATE_STATUS ${gl.getProgramParameter(program, gl.VALIDATE_STATUS)}\n\nMaterial Name: ${info.name}\nMaterial Type: ${info.type}\n\nProgram Info Log: ${programLog}\n${shaderErrors(gl, vertex, 'vertex')}\n${shaderErrors(gl, fragment, 'fragment')}`);
    }
    if (!own || stage >= fallbacks.length) return;
    if (stage === 0) {
      const log = ((gl.getShaderInfoLog(fragment) || '').trim() || programLog).split('\n').slice(0, 8).join('\n');
      if (record) record('world/earth', `the section shader does not compile\n${log}`);
      console.warn(`[world/earth] the section shader does not compile, the caps fall back to a flat colour\n${log}`);
    }
    for (const it of items) {
      it.cap.material.fragmentShader = fallbacks[stage];
      it.cap.material.needsUpdate = true;
    }
    stage++;
  };

  function update(camera, time) {
    renderer.state.buffers.stencil.setClear(128);
    shared.uTime.value = time;
    for (const it of items) {
      const vis = it.face.plane.distanceToPoint(camera.position) < 0;
      it.back.visible = vis;
      it.front.visible = vis;
      it.cap.visible = vis;
    }
  }

  return { group, update, items };
}
