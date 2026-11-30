import * as THREE from 'three'
import { HEAD } from './sdf'

/** Uniforms compartidos por todas las piezas del ajolote (una sola fuente de verdad). */
export function makeUniforms() {
  return {
    uTime: { value: 0 },
    uSwim: { value: 1 },
    uSwimPhase: { value: 0 },
    uPaddle: { value: 0.6 },
    uTuck: { value: 0 }, // 1 = patas pegadas al cuerpo (nado rápido)
    uBend: { value: 0 }, // curvatura lateral al girar
    uExpression: { value: new THREE.Vector4(0, 1, 0, 1) },
    uPortrait: { value: 0 },
    uHeadYaw: { value: 0 },
    uHeadPitch: { value: 0 },
    uHeadRoll: { value: 0 },
    uHeadVel: { value: 0 }, // velocidad de giro de la cabeza (inercia de branquias)
    uGillFlare: { value: 0 },
    uBreath: { value: 0 }, // bombeo de la garganta
    uGulp: { value: 0 }, // bocanada
    uBlink: { value: 0 },
    uEyeLook: { value: new THREE.Vector2() },
    uBody: { value: new THREE.Color('#F7A4C1') },
    uBelly: { value: new THREE.Color('#FDEBD5') },
    uGill: { value: new THREE.Color('#F45D91') },
    uSpots: { value: 1.0 },
    uCaustic: { value: 0.5 },
  }
}
export type AxoUniforms = ReturnType<typeof makeUniforms>

// ─────────────────────────── vértices ───────────────────────────
const COMMON = /* glsl */ `
uniform float uPortrait, uTime, uSwim, uSwimPhase, uPaddle, uTuck, uBend, uHeadYaw, uHeadPitch, uHeadRoll, uHeadVel;
uniform float uGillFlare, uBreath, uGulp, uBlink;
uniform vec2 uEyeLook;
uniform vec4 uExpression;
attribute vec4 aAnim;   // peso cabeza, peso pata, fase, delantera
varying vec3 vModel;
varying vec3 vRestN;
varying vec3 vWorld;
mat3 rY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
mat3 rX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }

// cabeza + columna: onda sinuosa horizontal (en S) que recorre todo el cuerpo hasta la cola
vec3 axoSpine(vec3 p, inout vec3 n){
  float hw = aAnim.x;
  float swimWave = sin(uSwimPhase + 1.15);
  float yaw = uHeadYaw - 0.67 * uPortrait + swimWave * 0.12 * uSwim;
  float pitch = (0.10 + 0.095 * uPortrait + uHeadPitch + sin(uTime * 0.9) * 0.025);
  float roll = uHeadRoll + sin(uSwimPhase + 0.7) * 0.045 * uSwim;
  mat3 H = rY(yaw * hw) * rZ(pitch * hw) * rX(roll * hw);
  vec3 piv = vec3(0.24, 0.0, 0.0);
  p = piv + H * (p - piv); n = H * n;

  float x = p.x;
  float body = 1.0 - smoothstep(-1.87, 0.62, x);
  float k = 2.65;
  float ph = x * k - uSwimPhase;
  float amp = (0.022 + 0.25 * pow(body, 1.55)) * uSwim;
  float behind = max(0.32 - x, 0.0);
  float lat = sin(ph) * amp + uBend * behind * behind * 0.115;
  float dlat = cos(ph) * amp * k - uBend * behind * 0.23;
  p.z += lat;
  n = normalize(vec3(n.x - dlat * n.z, n.y, n.z));
  // flotación vertical muy sutil (el nado real del ajolote es lateral, no arriba-abajo)
  p.y += sin(x * 1.8 - uTime * 1.5) * 0.014 * body;
  float twist = sin(uSwimPhase - x * 0.9) * 0.055 * body * uSwim;
  mat3 Rtwist = rX(twist);
  p.yz = (Rtwist * vec3(0.0, p.y, p.z)).yz;
  n = normalize(Rtwist * n);
  return p;
}
`

const LEGS = /* glsl */ `
attribute vec3 aPivot; // hombro / cadera
attribute vec4 aLeg2;   // codo + peso del antebrazo
attribute vec4 aLeg3;   // muñeca + peso de los dedos
vec3 axoLegs(vec3 p, inout vec3 n){
  float lw = aAnim.y;
  if (lw < 0.001) return p;
  float side = sign(aPivot.z);
  float front = aAnim.w;
  float ph = uSwimPhase * 0.55 + aAnim.z;
  float idle = 1.0 - uTuck;
  // hombro: remo amplio y fluido al nadar despacio, plegado hidrodinámico al acelerar
  float lift = (max(0.0, cos(ph)) * 0.42 * uPaddle + sin(ph * 0.5) * 0.08) * idle + 0.38 * uTuck;
  mat3 R1 = rY(-0.24 * uPortrait * front + sin(ph) * 0.58 * uPaddle * idle * side - side * mix(0.82, 1.05, front) * uTuck) * rX(-lift * side);
  vec3 q = aPivot + R1 * (p - aPivot);
  vec3 qn = R1 * n;
  // codo: se dobla con el paso y se estira al plegarse
  vec3 e = aPivot + R1 * (aLeg2.xyz - aPivot);
  float bend = (0.34 + 0.30 * sin(ph + 1.35)) * uPaddle * idle;
  mat3 R2 = rY(-side * bend) * rX(side * 0.18 * uTuck);
  q = mix(q, e + R2 * (q - e), aLeg2.w);
  qn = mix(qn, R2 * qn, aLeg2.w);
  // dedos: se abren y acompañan el empuje del agua
  vec3 w = e + R2 * ((aPivot + R1 * (aLeg3.xyz - aPivot)) - e);
  float curl = sin(ph * 2.0 + 0.5) * 0.26 * uPaddle * idle + 0.40 * uTuck;
  mat3 R3 = rZ(-curl) ;
  q = mix(q, w + R3 * (q - w), aLeg3.w);
  qn = mix(qn, R3 * qn, aLeg3.w);
  n = normalize(mix(n, qn, lw));
  return mix(p, q, lw);
}
`

// ─────────────────────────── fragmento ───────────────────────────
const FRAG_COMMON = /* glsl */ `
uniform float uTime, uSpots, uCaustic, uBlink;
uniform vec4 uExpression;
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

// Centro angular, radios y giro de las manchas de la frente y las mejillas.
const HEAD_MARKS = [
  [0.04, 1.08, 0.29, 0.099, 0.04],
  [0.49, 0.83, 0.245, 0.123, -0.24],
  [0.85, 1.07, 0.14, 0.071, 0.24],
  [0.89, 0.55, 0.13, 0.085, 0.49],
  [0.29, 0.61, 0.076, 0.052, -0.26],
  [1.08, 0.73, 0.075, 0.064, 0.08],
  [1.15, 0.34, 0.092, 0.077, 0.36],
  [1.27, 0.07, 0.105, 0.11, 0.25],
  [1.02, -0.13, 0.06, 0.080, -0.15],
  [1.13, -0.20, 0.055, 0.058, 0.25],
  [1.28, -0.16, 0.071, 0.060, 0.07],
  [0.91, -0.23, 0.043, 0.045, 0.10],
]

const SKIN = /* glsl */ `
float oval(vec2 p, vec2 radius, float turn){
  float c = cos(turn), s = sin(turn);
  float r = length((mat2(c, -s, s, c) * p) / radius);
  return 1.0 - smoothstep(0.72, 1.03, r);
}
float headMarks(){
  vec3 p = (vModel - vec3(${HEAD.x}, ${HEAD.y}, 0.0)) / vec3(${HEAD.rx}, ${HEAD.ry}, ${HEAD.rz});
  float az = atan(abs(p.z), max(0.0001, p.x));
  float el = atan(p.y, length(p.xz));
  vec2 uv = vec2(az, el) + step(0.0, p.z) * vec2(0.026 * sin(az * 4.0), 0.027 * cos(az * 3.3));
  float mark = 0.0;
  ${HEAD_MARKS.map(([x, y, rx, ry, turn]) =>
    `mark = max(mark, oval(uv - vec2(${x}, ${y}), vec2(${rx}, ${ry}), ${turn}));`).join('\n')}
  float forehead = mark * smoothstep(${HEAD.x - 0.04}, ${HEAD.x + 0.09}, vModel.x);
  vec2 top = vec2(vModel.x, abs(vModel.z));
  float crown = oval(top - vec2(0.58, 0.014), vec2(0.062, 0.092), -0.04);
  crown = max(crown, oval(top - vec2(0.50, 0.168), vec2(0.056, 0.074), 0.36));
  crown = max(crown, oval(top - vec2(0.67, 0.175), vec2(0.036, 0.046), 0.52));
  crown = max(crown, oval(top - vec2(0.75, 0.075), vec2(0.032, 0.042), -0.18));
  return max(forehead, crown * smoothstep(0.26, 0.35, vModel.y));
}
float backMarks(){
  float x = vModel.x;
  float az = atan(abs(vRestN.z), max(0.01, vRestN.y));
  float width = mix(0.153, 0.20, smoothstep(-1.55, -0.32, x));
  float mark = 0.0;
  for (int row = 0; row < 4; row++){
    float r = float(row);
    float s = x * 5.3 + 0.5 * sin(x * 2.6) + r * 0.48;
    vec2 cell = vec2(floor(s + 0.5), r);
    float h = h3(vec3(cell, 2.7));
    float angle = 0.14 + r * 0.38 + (h - 0.5) * 0.27;
    vec2 p = vec2((s - cell.x) * 0.17, (az - angle) * 0.28);
    vec2 size = vec2(width * (0.27 + h * 0.14), width * (0.17 + h * 0.09));
    mark = max(mark, oval(p, size, -0.52 + 0.45 * h));
  }
  return mark * (1.0 - smoothstep(0.18, 0.47, x))
              * smoothstep(-1.7, -1.47, x) * smoothstep(-0.30, 0.08, vRestN.y);
}
float legMarks(){
  vec2 p = vec2(vModel.x + 0.26 * vModel.y, vModel.y) * vec2(14.0, 16.0);
  p.x += step(0.0, vModel.z) * 0.29;
  vec2 cell = floor(p);
  vec2 center = vec2(0.35 + 0.30 * h3(vec3(cell, 2.1)), 0.38 + 0.24 * h3(vec3(cell, 4.8)));
  float speck = oval(fract(p) - center, vec2(0.24, 0.18), -0.4);
  return speck * smoothstep(-0.37, -0.20, vModel.y) * smoothstep(0.12, 0.62, abs(vRestN.z));
}
float softHeight(){
  return (n3(vModel * 47.0) - 0.5) * 0.6 + (n3(vModel * 105.0) - 0.5) * 0.25;
}
`

type Kind = 'body' | 'gill' | 'fin' | 'eye'

function patch<T extends THREE.MeshPhysicalMaterial | THREE.MeshDepthMaterial>(mat: T, U: AxoUniforms, kind: Kind) {
  mat.customProgramCacheKey = () => 'axolotl-' + kind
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
        vec3 rest = position;
        float lipWeight = smoothstep(0.78, 0.88, rest.x)
          * (1.0 - smoothstep(0.19, 0.32, abs(rest.z)))
          * (1.0 - smoothstep(0.066, 0.145, abs(rest.y + 0.105)));
        float sideLip = min(1.0, rest.z * rest.z / 0.035);
        float seam = -0.096 + 0.034 * sideLip;
        axoP.y += lipWeight * ((rest.y - seam) * (uExpression.y - 1.0) + sideLip * uExpression.z);
        axoP.z += lipWeight * rest.z * (uExpression.w - 1.0);
        axoP = axoLegs(axoP, objectNormal);`
      post = 'vMask = aMask;'
    } else if (kind === 'gill') {
      head = 'attribute vec4 aGill; varying vec4 vGill;'
      pre = `
        float gt = aGill.x;
        float tip = aGill.w;
        float fl = sin(uTime * (2.5 + tip * 1.5) + aGill.y + gt * 3.4);
        float fl2 = sin(uTime * 4.2 + aGill.y * 1.7 + gt * 5.2);
        float breathe = 0.5 + 0.5 * sin(uTime * 1.15 + aGill.z * 0.8);
        float open = uGillFlare + breathe * 0.42;
        axoP += vec3(-0.020, 0.036, 0.030 * aGill.z) * fl * gt * (1.0 + uGillFlare * 0.9);
        axoP += vec3(0.010, 0.006, 0.016 * aGill.z) * fl2 * tip * gt;
        axoP += vec3(-0.018 * uSwim, 0.044, 0.072 * aGill.z) * open * gt;
        axoP.z -= uHeadVel * 0.13 * gt * gt;`
      post = 'vGill = aGill;'
    } else if (kind === 'fin') {
      head = 'attribute vec2 aFin; varying vec2 vFin;'
      pre = `
        float fw = pow(aFin.x, 1.35);
        axoP.z += sin(axoP.x * 11.5 - uTime * 5.2 + axoP.y * 5.5) * 0.038 * fw;
        axoP.z += sin(axoP.x * 4.8 - uSwimPhase * 1.15 - 0.6) * 0.034 * fw * uSwim;
        axoP.y += sin(axoP.x * 8.0 - uTime * 3.4) * 0.014 * fw;`
      post = 'vFin = aFin;'
    } else {
      head = 'attribute vec3 aCenter; varying vec3 vEyeL; varying vec3 vEyeF;'
      pre = `
        vec3 rel = axoP - aCenter;
        vec3 across = normalize(vec3(-0.56 * sign(aCenter.z), 0.0, 0.83));
        float t = clamp(dot(rel, across) / 0.091, -1.0, 1.0);
        float closed = max(uBlink * 0.94, uExpression.x);
        rel.y *= 1.0 - closed;
        rel.y += clamp(uExpression.z * 0.66, -0.023, 0.032) * (1.0 - t*t) * uExpression.x;
        axoP = aCenter + rel;`
      post = 'vEyeL = position - aCenter; vEyeF = normalize(vec3(0.32 + uEyeLook.x * 0.35, 0.3 + uEyeLook.y * 0.35, sign(aCenter.z)));'
    }

    const deform = `
      vec3 objectNormal = vec3(normal);
      vec3 axoP = position;
      vModel = position;
      vRestN = normal;
      ${pre}
      axoP = axoSpine(axoP, objectNormal);
      ${post}`
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + head)
    if (mat instanceof THREE.MeshDepthMaterial) {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', deform + '\nvec3 transformed = axoP;')
      return
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <beginnormal_vertex>', deform)
      .replace('#include <begin_vertex>', 'vec3 transformed = axoP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')

    let fhead = ''
    let color = ''
    let normalMod = ''
    let extra = ''
    if (kind === 'body') {
      fhead = 'varying vec4 vMask;' + SKIN
      color = `
        float crown = smoothstep(0.02, 0.34, vModel.y) * (1.0 - vMask.x);
        vec3 base = mix(mix(uBody, uGill, crown * 0.10), uBelly, vMask.x * 0.90);
        float sp = max(headMarks(), backMarks());
        sp = mix(sp, legMarks() * 0.78, vMask.w);
        base = mix(base, mix(uBody, uGill, 0.86), sp * uSpots * (1.0 - vMask.x * 0.78));
        base = mix(base, mix(uBody, uGill, 0.48), vMask.y * 0.42);
        float pigment = n3(vModel * 17.0) - 0.5;
        base *= 1.0 + vec3(0.028, 0.056, 0.042) * pigment;
        // Borde rosado de la mucosa en la transición hacia el interior.
        float lip = smoothstep(0.0003, 0.004, vMask.z) * (1.0 - smoothstep(0.005, 0.014, vMask.z));
        base = mix(base, mix(uGill, uBody, 0.38), lip * 0.44);
        float mouth = smoothstep(0.001, 0.010, vMask.z);
        float tongue = oval(vec2(vModel.z, vModel.y + 0.160), vec2(0.162, 0.058), 0.0);
        tongue *= smoothstep(0.80, 0.93, vModel.x);
        vec3 inside = mix(vec3(0.22, 0.030, 0.058), vec3(0.88, 0.22, 0.28), tongue);
        diffuseColor.rgb = mix(base, inside, mouth);`
      normalMod = 'normal = bumpN(normal, -vViewPosition, softHeight() * 0.00034);'
      extra = `
        float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        // Brillo suave y cálido sin lavar las manchas de la frente.
        float softbox = pow(max(0.0, dot(normal, normalize(vec3(-0.24, 0.48, 0.84)))), 6.0);
        outgoingLight += vec3(0.18, 0.125, 0.145) * softbox;
        float outside = 1.0 - mouth;
        outgoingLight = mix(mix(inside, outgoingLight * 0.76, 0.48), outgoingLight, outside);
        outgoingLight += mix(uBody, uGill, 0.45) * pow(1.0 - ndv, 2.3) * 0.22 * outside;
        outgoingLight += vec3(1.0, 0.92, 0.93) * caustic(vWorld.xz * 2.2 + vWorld.y, uTime * 0.55) * uCaustic * 0.20 * (1.0 - vMask.x) * outside;`
    } else if (kind === 'gill') {
      fhead = 'varying vec4 vGill;'
      color = `
        float root = smoothstep(0.0, 0.44, vGill.x);
        vec3 stem = mix(mix(uBody, uGill, 0.38), uGill, root * 0.72);
        vec3 fringe = mix(uGill * 0.86, mix(uGill, uBelly, 0.50), smoothstep(0.18, 1.0, vGill.w));
        diffuseColor.rgb = mix(stem, fringe, step(0.15, vGill.w));`
      extra = `
        float ndv = max(0.0, dot(normal, normalize(vViewPosition)));
        outgoingLight += mix(uGill, uBody, 0.36) * pow(1.0 - ndv, 2.0) * mix(0.20, 0.34, vGill.w);`
    } else if (kind === 'fin') {
      fhead = 'varying vec2 vFin;'
      color = `
        float w = vFin.x, u = vFin.y;
        vec3 root = mix(uBody, uGill, 0.28);
        vec3 pearl = mix(uBody, vec3(0.98, 0.86, 0.96), 0.66);
        float tip = smoothstep(0.78, 0.99, u);
        vec3 base = mix(root, pearl, max(tip * 0.68, smoothstep(0.02, 0.72, w)));
        float veins = u * 16.0 + 0.85 * w * w + 0.22 * sin(u * 30.0 + w * 3.1);
        float split = smoothstep(0.28, 0.78, w);
        float branchDist = abs(fract(veins - split * 0.34) - 0.5);
        float branch = (1.0 - smoothstep(0.018, 0.11 + fwidth(veins), branchDist)) * split;
        float vein = 1.0 - smoothstep(0.02, 0.18, abs(fract(veins) - 0.5));
        vein = max(vein, branch * 0.55);
        float taper = smoothstep(0.06, 0.24, w) * (1.0 - smoothstep(0.68, 0.995, w));
        float edge = smoothstep(0.86, 1.0, w);
        diffuseColor.rgb = mix(base, mix(uGill, uBody, 0.42), vein * taper * (0.34 + 0.14 * sin(u * 42.0) * sin(u * 42.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uBody, vec3(1.0, 0.95, 1.0), 0.74), edge * 0.78);
        diffuseColor.a = mix(0.68 - tip * 0.14, 0.48, smoothstep(0.0, 0.66, w)) + edge * 0.28;`
      extra = `
        float rim = pow(1.0 - max(0.0, dot(normal, normalize(vViewPosition))), 2.3);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb, 0.64);
        outgoingLight += diffuseColor.rgb * (rim * 0.16 + smoothstep(0.86, 1.0, vFin.x) * 0.22);`
    } else {
      fhead = 'varying vec3 vEyeL; varying vec3 vEyeF;'
      color = `
        float f = dot(normalize(vEyeL), vEyeF);
        diffuseColor.rgb = mix(vec3(0.008, 0.006, 0.011), vec3(0.001, 0.001, 0.002), smoothstep(0.30, 0.88, f));`
      extra = `
        float glint = dot(normal, normalize(vec3(-0.22, 0.48, 0.85)));
        float reflection = smoothstep(0.920, 0.995, glint);
        float highlight = smoothstep(0.968, 0.980, glint);
        float spark = smoothstep(0.992, 0.997, dot(normal, normalize(vec3(0.36, -0.22, 0.91))));
        outgoingLight += vec3(0.10, 0.10, 0.13) * reflection;
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.99, 0.99), max(highlight * 0.98, spark * 0.42) * (1.0 - uBlink));
        outgoingLight = mix(outgoingLight, vec3(0.016, 0.007, 0.012), uExpression.x);`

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
    roughness: 0.49, clearcoat: 0.16, clearcoatRoughness: 0.38,
    sheen: 0.51, sheenRoughness: 0.50, sheenColor: new THREE.Color('#ffd6e2'), envMapIntensity: 0.38,
  }), U, 'body')
  const gill = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.47, sheen: 0.38, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9fb8'),
    clearcoat: 0.16, envMapIntensity: 0.25,
  }), U, 'gill')
  const fin = patch(new THREE.MeshPhysicalMaterial({
    roughness: 0.35, metalness: 0, clearcoat: 0.45, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, forceSinglePass: true, envMapIntensity: 0.42,
  }), U, 'fin')
  const eye = patch(new THREE.MeshPhysicalMaterial({
    specularIntensity: 0.37, roughness: 0.21, clearcoat: 0.19, clearcoatRoughness: 0.13, envMapIntensity: 0.16,
  }), U, 'eye')
  const shadow = (kind: Kind) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, kind)
  return { body, gill, fin, eye, bodyDepth: shadow('body'), gillDepth: shadow('gill'), eyeDepth: shadow('eye') }
}
