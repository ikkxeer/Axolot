import * as THREE from 'three'

/** Uniforms compartidos por todas las piezas del ajolote (una sola fuente de verdad). */
export function makeUniforms() {
  return {
    uTime: { value: 0 },
    uSwim: { value: 1 },
    uSwimPhase: { value: 0 },
    uPaddle: { value: 0.6 },
    uHeadYaw: { value: 0 },
    uHeadPitch: { value: 0 },
    uGillFlare: { value: 0 },
    uBlink: { value: 0 },
    uBody: { value: new THREE.Color('#F4A6BC') },
    uBelly: { value: new THREE.Color('#FFE6EC') },
    uGill: { value: new THREE.Color('#E0668C') },
    uSpots: { value: 0.15 },
    uCaustic: { value: 0.5 },
  }
}
export type AxoUniforms = ReturnType<typeof makeUniforms>

const COMMON = /* glsl */ `
uniform float uTime, uSwim, uSwimPhase, uPaddle, uHeadYaw, uHeadPitch, uGillFlare, uBlink;
attribute vec4 aAnim;   // peso cabeza, peso pata, fase, -
attribute vec3 aPivot;  // hombro / cadera
varying vec3 vModel;
varying vec3 vWorld;
mat3 rY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
mat3 rX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
vec3 axoDeform(vec3 p, inout vec3 n){
  float lw = aAnim.y;
  if (lw > 0.001) {
    float ph = uSwimPhase * 0.55 + aAnim.z;
    float side = sign(aPivot.z);
    float sw = sin(ph) * 0.45 * uPaddle * lw;
    float lift = max(0.0, cos(ph)) * 0.3 * uPaddle * lw;
    mat3 R = rY(sw * side) * rX(-lift * side);
    p = aPivot + R * (p - aPivot); n = R * n;
  }
  float hw = aAnim.x;
  mat3 H = rY(uHeadYaw * hw) * rZ(uHeadPitch * hw);
  vec3 piv = vec3(0.36, 0.0, 0.0);
  p = piv + H * (p - piv); n = H * n;
  float x = p.x;
  float tw = smoothstep(0.2, -1.75, x); tw *= tw;
  float k = 3.0;
  float ph2 = x * k - uSwimPhase;
  float amp = 0.17 * uSwim;
  p.z += sin(ph2) * amp * tw + sin(uSwimPhase * 0.33) * 0.035 * uSwim * smoothstep(0.5, -1.2, x);
  float dw = cos(ph2) * amp * tw * k;
  n = normalize(vec3(n.x - dw * n.z, n.y, n.z));
  p.y += sin(x * 2.2 - uSwimPhase * 0.8) * 0.018 * tw * uSwim;
  return p;
}
`

const FRAG_COMMON = /* glsl */ `
uniform float uTime, uSpots, uCaustic;
uniform vec3 uBody, uBelly, uGill;
varying vec3 vModel;
varying vec3 vWorld;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float caustic(vec2 uv, float t){
  vec2 p = mod(uv, 6.28318530718) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
`

type Kind = 'body' | 'gill' | 'fin' | 'eye'

function patch(mat: THREE.MeshPhysicalMaterial, U: AxoUniforms, kind: Kind) {
  mat.customProgramCacheKey = () => 'axo-' + kind
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    let pre = ''
    let vary = ''
    let pass = ''
    if (kind === 'body') {
      vary = 'attribute vec4 aMask; varying vec4 vMask;'
      pass = 'vMask = aMask;'
    } else if (kind === 'gill') {
      vary = 'attribute vec4 aGill; varying vec4 vGill;'
      pre = `
        float gt = aGill.x;
        float fl = sin(uTime * 2.3 + aGill.y + gt * 2.6);
        axoP += vec3(-0.012, 0.026, 0.02 * aGill.z) * fl * gt * (1.0 + uGillFlare * 1.5);
        axoP += vec3(0.0, 0.05, 0.07 * aGill.z) * uGillFlare * gt;`
      pass = 'vGill = aGill;'
    } else if (kind === 'fin') {
      vary = 'attribute vec2 aFin; varying vec2 vFin;'
      pre = 'axoP.z += sin(axoP.x * 9.0 - uTime * 3.2) * 0.014 * aFin.x;'
      pass = 'vFin = aFin;'
    } else {
      vary = 'attribute vec3 aCenter;'
      pre = 'axoP = aCenter + (axoP - aCenter) * vec3(1.0, mix(1.0, 0.12, uBlink), 1.0);'
    }

    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + COMMON + vary)
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = vec3(normal);
        vec3 axoP = position;
        vModel = position;
        ${pre}
        axoP = axoDeform(axoP, objectNormal);
        ${pass}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = axoP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')

    let color = ''
    let extra = ''
    let fv = ''
    if (kind === 'body') {
      fv = 'varying vec4 vMask;'
      color = `
        vec3 base = mix(uBody, uBelly, vMask.x);
        float sp = smoothstep(0.6, 0.78, n3(vModel * vec3(10.0, 12.0, 10.0))) * (1.0 - vMask.x);
        sp += smoothstep(0.7, 0.82, n3(vModel * 26.0 + 4.0)) * (1.0 - vMask.x) * 0.6;
        base = mix(base, base * vec3(0.55, 0.5, 0.62), clamp(sp, 0.0, 1.0) * uSpots);
        base = mix(base, mix(uBody, uGill, 0.75), vMask.y * 0.55);
        float mz = vModel.z;
        float mxc = 0.982 - 1.75 * mz * mz, myc = -0.052 + 0.55 * mz * mz;
        float mg = length(vec2((vModel.x - mxc) * 0.6, vModel.y - myc));
        float mouth = (1.0 - smoothstep(0.0045, 0.0085, mg)) * (1.0 - smoothstep(0.2, 0.235, abs(mz)));
        base = mix(base, uGill * 0.42, mouth);
        base = mix(base, mix(uBelly, uGill, 0.45), vMask.w * 0.7);
        diffuseColor.rgb = base;`
      extra = `
        vec3 Vd = normalize(vViewPosition);
        float ndv = clamp(dot(normal, Vd), 0.0, 1.0);
        outgoingLight += mix(uGill, uBody, 0.5) * pow(1.0 - ndv, 2.5) * 0.22;
        outgoingLight += vec3(1.0, 0.99, 0.96) * caustic(vWorld.xz * 2.2 + vWorld.y, uTime * 0.55) * uCaustic * (1.0 - vMask.x);`
    } else if (kind === 'gill') {
      fv = 'varying vec4 vGill;'
      color = `
        vec3 base = mix(uGill * 0.92, mix(uGill, uBody, 0.35), vGill.w);
        base = mix(base, mix(uGill, vec3(1.0), 0.18), smoothstep(0.6, 1.0, vGill.x) * 0.5);
        diffuseColor.rgb = base;`
      extra = `
        vec3 Vd = normalize(vViewPosition);
        float ndv = clamp(dot(normal, Vd), 0.0, 1.0);
        outgoingLight += mix(uGill, vec3(1.0, 0.85, 0.9), 0.35) * pow(1.0 - ndv, 2.0) * 0.25;`
    } else if (kind === 'fin') {
      fv = 'varying vec2 vFin;'
      color = `
        float veins = smoothstep(0.55, 1.0, sin(vFin.y * 150.0) * 0.5 + 0.5) * 0.08;
        vec3 base = mix(mix(uBody, uGill, 0.25), mix(uBelly, uBody, 0.4), vFin.x * 0.8);
        base *= 1.0 - veins;
        diffuseColor.rgb = base;
        diffuseColor.a = mix(0.96, 0.62, smoothstep(0.1, 1.0, vFin.x));`
      extra = `outgoingLight += uGill * 0.12;`
    }

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_COMMON + fv)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color)
      .replace('#include <opaque_fragment>', extra + '\n#include <opaque_fragment>')
  }
  return mat
}

export function makeMaterials(U: AxoUniforms) {
  const body = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32,
    sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd6e2'), envMapIntensity: 0.9,
  }), U, 'body')
  const gill = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.55, metalness: 0, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffe0ea'),
    clearcoat: 0.25, envMapIntensity: 0.7,
  }), U, 'gill')
  const fin = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.38, metalness: 0, clearcoat: 0.4, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, envMapIntensity: 0.8,
  }), U, 'fin')
  const eye = patch(new THREE.MeshPhysicalMaterial({
    color: '#2a1d36', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4,
  }), U, 'eye')
  return { body, gill, fin, eye }
}
