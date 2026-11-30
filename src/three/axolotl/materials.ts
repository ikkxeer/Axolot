import * as THREE from 'three'

/** Uniforms compartidos por todas las piezas del ajolote (una sola fuente de verdad). */
export function makeUniforms() {
  return {
    uTime: { value: 0 },
    uSwim: { value: 1 },
    uSwimPhase: { value: 0 },
    uPaddle: { value: 0.6 },
    uTuck: { value: 0 }, // 1 = patas pegadas al cuerpo (nado rápido)
    uBend: { value: 0 }, // curvatura lateral al girar
    uHeadYaw: { value: 0 },
    uHeadPitch: { value: 0 },
    uHeadRoll: { value: 0 },
    uHeadVel: { value: 0 }, // velocidad de giro de la cabeza (inercia de branquias)
    uGillFlare: { value: 0 },
    uBreath: { value: 0 }, // bombeo de la garganta
    uGulp: { value: 0 }, // bocanada
    uBlink: { value: 0 },
    uEyeLook: { value: new THREE.Vector2() },
    uBody: { value: new THREE.Color('#F4A6BC') },
    uBelly: { value: new THREE.Color('#FFE6EC') },
    uGill: { value: new THREE.Color('#E0668C') },
    uSpots: { value: 0.15 },
    uCaustic: { value: 0.5 },
  }
}
export type AxoUniforms = ReturnType<typeof makeUniforms>

// ─────────────────────────── vértices ───────────────────────────
const COMMON = /* glsl */ `
uniform float uTime, uSwim, uSwimPhase, uPaddle, uTuck, uBend, uHeadYaw, uHeadPitch, uHeadRoll, uHeadVel;
uniform float uGillFlare, uBreath, uGulp, uBlink;
uniform vec2 uEyeLook;
attribute vec4 aAnim;   // peso cabeza, peso pata, fase, delantera
attribute vec3 aPivot;  // hombro / cadera
varying vec3 vModel;
varying vec3 vRestN;
varying vec3 vWorld;
mat3 rY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
mat3 rX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }

// cabeza + columna: la onda nace detrás del cuello y crece hacia la cola
vec3 axoSpine(vec3 p, inout vec3 n){
  float hw = aAnim.x;
  float yaw = uHeadYaw + sin(uSwimPhase + 1.3) * 0.07 * uSwim;
  mat3 H = rY(yaw * hw) * rZ((uHeadPitch + sin(uTime * 0.9) * 0.025) * hw) * rX(uHeadRoll * hw);
  vec3 piv = vec3(0.24, 0.0, 0.0);
  p = piv + H * (p - piv); n = H * n;

  float x = p.x;
  float body = smoothstep(0.55, -1.75, x);
  float k = 3.0;
  float ph = x * k - uSwimPhase;
  float amp = (0.012 + 0.165 * body * body) * uSwim;
  float behind = max(0.24 - x, 0.0);
  float lat = sin(ph) * amp + uBend * behind * behind * 0.085;
  float dlat = cos(ph) * amp * k - uBend * behind * 0.17;
  p.z += lat;
  n = normalize(vec3(n.x - dlat * n.z, n.y, n.z));
  p.y += sin(x * 2.2 - uSwimPhase * 0.8) * 0.02 * body * uSwim;
  return p;
}
`

const LEGS = /* glsl */ `
attribute vec4 aLeg2;   // codo + peso del antebrazo
attribute vec4 aLeg3;   // muñeca + peso de los dedos
vec3 axoLegs(vec3 p, inout vec3 n){
  float lw = aAnim.y;
  if (lw < 0.001) return p;
  float side = sign(aPivot.z);
  float front = aAnim.w;
  float ph = uSwimPhase * 0.55 + aAnim.z;
  float idle = 1.0 - uTuck;
  // hombro: remo cuando pasea, plegado hacia atrás cuando nada rápido
  float lift = (max(0.0, cos(ph)) * 0.3 * uPaddle) * idle + 0.32 * uTuck;
  mat3 R1 = rY(sin(ph) * 0.42 * uPaddle * idle * side - side * mix(0.75, 0.95, front) * uTuck) * rX(-lift * side);
  vec3 q = aPivot + R1 * (p - aPivot);
  vec3 qn = R1 * n;
  // codo: se dobla con el paso y se estira al plegarse
  vec3 e = aPivot + R1 * (aLeg2.xyz - aPivot);
  float bend = (0.28 + 0.22 * sin(ph + 1.4)) * uPaddle * idle;
  mat3 R2 = rY(-side * bend) * rX(side * 0.15 * uTuck);
  q = mix(q, e + R2 * (q - e), aLeg2.w);
  qn = mix(qn, R2 * qn, aLeg2.w);
  // dedos: se abren y se encogen
  vec3 w = e + R2 * ((aPivot + R1 * (aLeg3.xyz - aPivot)) - e);
  float curl = sin(ph * 2.0 + 0.6) * 0.18 * uPaddle * idle + 0.35 * uTuck;
  mat3 R3 = rZ(-curl) ;
  q = mix(q, w + R3 * (q - w), aLeg3.w);
  qn = mix(qn, R3 * qn, aLeg3.w);
  n = normalize(mix(n, qn, lw));
  return mix(p, q, lw);
}
`

// ─────────────────────────── fragmento ───────────────────────────
const FRAG_COMMON = /* glsl */ `
uniform float uTime, uSpots, uCaustic;
uniform vec3 uBody, uBelly, uGill;
varying vec3 vModel;
varying vec3 vRestN;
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
// relieve procedural (bump mapping sin texturas, en espacio de vista)
vec3 bumpN(vec3 N, vec3 pos, float h){
  vec3 dpx = dFdx(pos), dpy = dFdy(pos);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - g);
}
`

/** Lunares (ruido celular 3D) y relieve muy suave de piel de arcilla. */
const SKIN = /* glsl */ `
float dots(vec3 p){
  vec3 c = floor(p);
  float m = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec3 o = c + vec3(float(i), float(j), float(k));
    if (h3(o + 5.0) < 0.42) continue;
    vec3 q = o + vec3(h3(o), h3(o + 7.1), h3(o + 3.3));
    float r = 0.16 + 0.24 * h3(o + 11.0);
    m = max(m, smoothstep(r, r - 0.06, length(p - q)));
  }
  return m;
}
float spotMask(){
  float top = smoothstep(-0.35, 0.15, vRestN.y);
  float face = 1.0 - smoothstep(0.75, 0.95, vRestN.x) * smoothstep(0.7, 0.9, vModel.x);
  return top * face;
}
float ellD(vec3 p, vec3 r){ float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
// misma boca que en el SDF: 1 dentro de la cavidad
float mouthInside(){
  vec3 p = vModel;
  float m = ellD(p - vec3(0.99, -0.09 + 1.1 * p.z * p.z, 0.0), vec3(0.13, 0.062, 0.175));
  float lip = p.y - (-0.05 + 1.25 * p.z * p.z);
  return (1.0 - smoothstep(0.0, 0.009, abs(max(m, lip)))) * step(0.84, p.x);
}
float softHeight(){ return (n3(vModel * 40.0) - 0.5) * 0.6 + (n3(vModel * 110.0) - 0.5) * 0.25; }
`

type Kind = 'body' | 'gill' | 'fin' | 'eye'

function patch(mat: THREE.MeshPhysicalMaterial, U: AxoUniforms, kind: Kind) {
  mat.customProgramCacheKey = () => 'axo2-' + kind
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U)
    let head = ''
    let pre = ''
    let post = ''
    if (kind === 'body') {
      head = LEGS + 'attribute vec4 aMask; varying vec4 vMask;'
      pre = `
        // respiración: la garganta bombea, el tronco se hincha despacio
        float throat = smoothstep(0.3, 0.5, axoP.x) * smoothstep(0.95, 0.75, axoP.x) * smoothstep(-0.05, -0.2, axoP.y);
        float torso = smoothstep(0.55, 0.0, abs(axoP.x + 0.05)) * (1.0 - aAnim.y);
        axoP += objectNormal * (throat * (0.5 + 0.5 * sin(uTime * 3.4)) * 0.012 * uBreath + torso * sin(uTime * 1.25) * 0.005);
        // bocanada: la mandíbula baja girando sobre la bisagra
        float jaw = smoothstep(0.72, 0.9, axoP.x) * smoothstep(-0.03, -0.09, axoP.y);
        mat3 J = rZ(-uGulp * 0.07);
        vec3 hinge = vec3(0.72, -0.05, 0.0);
        axoP = mix(axoP, hinge + J * (axoP - hinge), jaw);
        objectNormal = normalize(mix(objectNormal, J * objectNormal, jaw));
        axoP = axoLegs(axoP, objectNormal);`
      post = 'vMask = aMask;'
    } else if (kind === 'gill') {
      head = 'attribute vec4 aGill; varying vec4 vGill;'
      pre = `
        float gt = aGill.x;
        float tip = aGill.w;
        float fl = sin(uTime * (2.1 + tip * 1.3) + aGill.y + gt * 3.0);
        float fl2 = sin(uTime * 3.7 + aGill.y * 1.7 + gt * 5.0);
        float breathe = 0.5 + 0.5 * sin(uTime * 0.85 + aGill.z);
        float open = uGillFlare + breathe * 0.35;
        axoP += vec3(-0.012, 0.024, 0.02 * aGill.z) * fl * gt * (1.0 + uGillFlare);
        axoP += vec3(0.006, 0.0, 0.01 * aGill.z) * fl2 * tip * gt;
        axoP += vec3(0.0, 0.035, 0.06 * aGill.z) * open * gt;
        axoP.z -= uHeadVel * 0.09 * gt * gt;`
      post = 'vGill = aGill;'
    } else if (kind === 'fin') {
      head = 'attribute vec2 aFin; varying vec2 vFin;'
      pre = `
        float fw = pow(aFin.x, 1.4);
        axoP.z += sin(axoP.x * 13.0 - uTime * 4.6 + axoP.y * 6.0) * 0.02 * fw;
        axoP.z += sin(axoP.x * 5.0 - uSwimPhase * 1.2) * 0.012 * fw * uSwim;
        axoP.y += sin(axoP.x * 9.0 - uTime * 3.0) * 0.006 * fw;`
      post = 'vFin = aFin;'
    } else {
      head = 'attribute vec3 aCenter; varying vec3 vEyeL; varying vec3 vEyeF;'
      pre = 'axoP = aCenter + (axoP - aCenter) * vec3(1.0, mix(1.0, 0.1, uBlink), 1.0);'
      post = 'vEyeL = position - aCenter; vEyeF = normalize(vec3(0.32 + uEyeLook.x * 0.35, 0.3 + uEyeLook.y * 0.35, sign(aCenter.z)));'
    }

    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + COMMON + head)
      .replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = vec3(normal);
        vec3 axoP = position;
        vModel = position;
        vRestN = normal;
        ${pre}
        axoP = axoSpine(axoP, objectNormal);
        ${post}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = axoP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')

    let fhead = ''
    let color = ''
    let normalMod = ''
    let extra = ''
    if (kind === 'body') {
      fhead = 'varying vec4 vMask;' + SKIN
      color = `
        vec3 base = mix(uBody, uBelly, vMask.x);
        float sp = dots(vModel * 9.5) + dots(vModel * 19.0 + 3.0) * 0.8;
        base = mix(base, mix(uBody, uGill, 0.55), clamp(sp, 0.0, 1.0) * spotMask() * uSpots * (1.0 - vMask.x * 0.85));
        base = mix(base, mix(uBody, uGill, 0.45), vMask.y * 0.45);
        base = mix(base, mix(uBelly, uBody, 0.5), vMask.w * 0.5);
        // interior de la boca: oscuro y en sombra; lengua rosada abajo y al fondo
        vec3 mouthIn = mix(uGill, vec3(0.3, 0.04, 0.12), 0.68);
        vec3 tongue = mix(uGill, vec3(1.0, 0.62, 0.68), 0.35);
        float yy = vModel.y - 1.1 * vModel.z * vModel.z;
        float tg = smoothstep(-0.112, -0.13, yy) * smoothstep(0.98, 0.9, vModel.x);
        vec3 inside = mix(mouthIn, tongue, tg) * mix(0.75, 1.0, tg);
        base = mix(base, inside, mouthInside());
        diffuseColor.rgb = base;`
      normalMod = 'normal = bumpN(normal, -vViewPosition, softHeight() * 0.0018);'
      extra = `
        vec3 Vd = normalize(vViewPosition);
        float ndv = clamp(dot(normal, Vd), 0.0, 1.0);
        outgoingLight += mix(uBody, uGill, 0.35) * pow(1.0 - ndv, 2.2) * 0.3;
        outgoingLight += diffuseColor.rgb * 0.1;
        outgoingLight += vec3(1.0, 0.99, 0.96) * caustic(vWorld.xz * 2.2 + vWorld.y, uTime * 0.55) * uCaustic * 0.6 * (1.0 - vMask.x);`
    } else if (kind === 'gill') {
      fhead = 'varying vec4 vGill;'
      color = `
        vec3 base = mix(uGill * 0.9, mix(uGill, uBody, 0.12), vGill.w * 0.7);
        base = mix(base, mix(uGill, vec3(1.0, 0.8, 0.85), 0.15), smoothstep(0.85, 1.0, vGill.w) * 0.6);
        diffuseColor.rgb = base;`
      extra = `
        vec3 Vd = normalize(vViewPosition);
        float ndv = clamp(dot(normal, Vd), 0.0, 1.0);
        outgoingLight += uGill * pow(1.0 - ndv, 2.0) * 0.22;`
    } else if (kind === 'fin') {
      fhead = 'varying vec2 vFin;'
      color = `
        vec3 lilac = vec3(0.82, 0.66, 0.92);
        vec3 base = mix(mix(uBody, uGill, 0.2), mix(uBody, lilac, 0.38), smoothstep(0.0, 0.9, vFin.x));
        float vein = 1.0 - smoothstep(0.0, 0.08, abs(fract(vFin.y * 34.0 + vFin.x * 0.6) - 0.5) * 2.0 - 0.9);
        base = mix(base, mix(uGill, lilac, 0.4), clamp(vein, 0.0, 1.0) * 0.35 * smoothstep(0.05, 0.4, vFin.x));
        diffuseColor.rgb = base;
        diffuseColor.a = mix(0.95, 0.6, smoothstep(0.05, 0.9, vFin.x)) + smoothstep(0.93, 1.0, vFin.x) * 0.2;`
      extra = 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.02, 0.55);'
    } else {
      fhead = 'varying vec3 vEyeL; varying vec3 vEyeF;'
      color = `
        vec3 d = normalize(vEyeL);
        float f = dot(d, vEyeF);
        diffuseColor.rgb = mix(vec3(0.16, 0.09, 0.15), vec3(0.08, 0.04, 0.08), smoothstep(0.6, 0.95, f));`
      extra = `
        // reflejos "pintados": fijos en pantalla, como en animación
        float h1 = smoothstep(0.972, 0.982, dot(normal, normalize(vec3(-0.35, 0.5, 0.8))));
        float h2 = smoothstep(0.992, 0.996, dot(normal, normalize(vec3(0.3, -0.28, 0.9))));
        outgoingLight = mix(outgoingLight, vec3(1.0), max(h1, h2 * 0.8));`
    }

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_COMMON + fhead)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normalMod)
      .replace('#include <opaque_fragment>', extra + '\n#include <opaque_fragment>')
  }
  return mat
}

export function makeMaterials(U: AxoUniforms) {
  const body = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.55, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.4,
    sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd6e2'), envMapIntensity: 0.75,
  }), U, 'body')
  const gill = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.62, metalness: 0, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9fb8'),
    clearcoat: 0.08, envMapIntensity: 0.45,
  }), U, 'gill')
  const fin = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.35, metalness: 0, clearcoat: 0.45, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, envMapIntensity: 0.8,
  }), U, 'fin')
  const eye = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5,
  }), U, 'eye')
  return { body, gill, fin, eye }
}
