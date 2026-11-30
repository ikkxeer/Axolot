/** Shaders GLSL del mundo submarino (fondo, partículas, burbujas, post-proceso, tinta). */

export const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; mat2 m = mat2(1.6,1.2,-1.2,1.6);
  for (int i = 0; i < 5; i++){ v += a * vnoise(p); p = m * p; a *= 0.5; } return v; }
float caustic(vec2 uv, float t){
  vec2 p = mod(uv, 6.28318530718) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++){
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
vec3 toLinear(vec3 c){ return pow(c, vec3(2.2)); }
`

export const FULL_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

/** Burbujas metaball: suma de campos r²/d² (>1 = dentro); se funden como gelatina. */
export const BUBBLE_FIELD = /* glsl */ `
vec2 h22(float n){ return fract(sin(vec2(n * 12.9898, n * 78.233)) * 43758.5453); }
float bubbleField(vec2 p, vec2 o, float prog){
  float s = 0.0;
  for (int i = 0; i < 14; i++){
    float fi = float(i);
    vec2 c = i == 0 ? o : o + (h22(fi + 3.0) - 0.5) * vec2(4.2, 2.6);
    float delay = length(c - o) * 0.18 + h22(fi + 9.0).x * 0.12;
    float r = max(0.0, (prog * 1.7 - delay)) * (1.5 + h22(fi + 1.0).y * 0.8);
    float d = length(p - c);
    s += (r * r) / (d * d + 1e-4);
  }
  return s;
}
`

/** Fondo "golosina": manchas suaves que derivan, lunares, destellos y cambio de capítulo con burbujas. */
export const BG_FRAG = /* glsl */ `
uniform vec2 uRes; uniform float uTime;
uniform vec3 uColA, uColB; uniform float uInk; uniform vec2 uOrigin;
uniform vec2 uMouse; uniform float uMouseVel; uniform float uScroll; uniform float uNight;
${NOISE}
${BUBBLE_FIELD}
vec3 candy(vec3 base, vec2 p, float seed){
  // cuatro manchas de luz y color que derivan despacio (gradiente de malla orgánico)
  vec3 col = base;
  for (int i = 0; i < 4; i++){
    float fi = float(i) + seed;
    vec2 c = vec2(sin(uTime * 0.07 * (1.0 + fi * 0.3) + fi * 2.1) * 1.5, cos(uTime * 0.05 * (1.0 + fi * 0.2) + fi * 1.3) * 0.9);
    float w = exp(-dot(p - c, p - c) * (0.55 + 0.25 * sin(fi)));
    vec3 tint = mod(fi, 2.0) < 1.0 ? mix(base, vec3(1.0), 0.55) : base * vec3(0.93, 0.88, 1.02);
    col = mix(col, tint, w * 0.55);
  }
  return col;
}
void main(){
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec2 dm = p - uMouse; float r = length(dm);
  vec2 pw = p + dm / (r + 0.06) * exp(-r * r * 4.0) * (0.012 + uMouseVel * 0.07) * sin(r * 16.0 - uTime * 4.0);

  // cambio de capítulo: burbujas que crecen y se funden
  float f = bubbleField(pw, uOrigin, uInk);
  float inside = smoothstep(0.97, 1.03, f);
  float rim = smoothstep(0.82, 0.97, f) * (1.0 - inside);
  vec3 a = candy(uColA, pw, 0.0), b = candy(uColB, pw, 3.0);
  vec3 col = mix(a, b, inside);
  col = mix(col, mix(uColB, vec3(1.0), 0.65), rim * 0.8);   // borde brillante de la burbuja

  // lunares de fondo (patrón propio de la marca) que suben con el scroll
  vec2 g = pw * 7.0 + vec2(0.0, uScroll * 2.2);
  vec2 gc = fract(g) - 0.5;
  float dotm = smoothstep(0.09, 0.06, length(gc)) * (0.5 + 0.5 * step(0.5, fract((floor(g.x) + floor(g.y)) * 0.5)));
  col = mix(col, mix(col, vec3(1.0), 0.6), dotm * 0.35);

  // destellos de cuatro puntas
  vec2 sg = pw * 2.2 + vec2(0.0, uScroll * 0.8);
  vec2 cell = floor(sg); vec2 sp = fract(sg) - 0.5 - (vec2(hash21(cell), hash21(cell + 4.0)) - 0.5) * 0.6;
  float tw = pow(0.5 + 0.5 * sin(uTime * 2.0 + hash21(cell) * 30.0), 4.0) * step(0.82, hash21(cell + 9.0));
  float star = max(0.0, 1.0 - abs(sp.x) * 40.0 - abs(sp.y) * 4.0) + max(0.0, 1.0 - abs(sp.y) * 40.0 - abs(sp.x) * 4.0);
  col = mix(col, vec3(1.0), clamp(star, 0.0, 1.0) * tw * 0.9);

  // modo noche: el mismo mundo a la luz de la luna
  vec3 night = col * vec3(0.22, 0.18, 0.36) + vec3(0.09, 0.06, 0.17);
  col = mix(col, night, uNight);
  col *= 1.0 - 0.025 * vnoise(p * 90.0);
  gl_FragColor = vec4(toLinear(clamp(col, 0.0, 1.0)), 0.0);
}
`

/** Plancton y bokeh: puntos suaves que derivan; los más cercanos se desenfocan. */
export const PARTICLE_VERT = /* glsl */ `
attribute vec4 aSeed; // tamaño, velocidad, fase, brillo
uniform float uTime, uDpr, uScroll;
varying float vA;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uTime * aSeed.y + uScroll * 0.9 + 4.0, 8.0) - 4.0;
  p.x += sin(uTime * 0.3 + aSeed.z) * 0.25;
  p.z += cos(uTime * 0.21 + aSeed.z * 1.3) * 0.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = -mv.z;
  float blur = smoothstep(5.0, 1.5, depth);
  gl_PointSize = aSeed.x * uDpr * (180.0 / depth) * (1.0 + blur * 4.0);
  vA = aSeed.w * mix(1.0, 0.25, blur) * smoothstep(16.0, 6.0, depth);
  gl_Position = projectionMatrix * mv;
}
`
export const PARTICLE_FRAG = /* glsl */ `
uniform vec3 uTint;
varying float vA;
void main(){
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, r) * vA;
  gl_FragColor = vec4(mix(vec3(1.0), uTint, 0.35) * a, a);
}
`

/** Burbujas: solo borde de Fresnel + un brillo, el centro es transparente. */
export const BUBBLE_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`
export const BUBBLE_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main(){
  float fr = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 2.4);
  float spec = pow(clamp(dot(reflect(-normalize(vec3(-0.4, 0.8, 0.5)), vN), vV), 0.0, 1.0), 40.0);
  float a = clamp(fr * 0.75 + spec, 0.0, 1.0) * 0.8;
  gl_FragColor = vec4(vec3(1.0) * a, a);
}
`

/** Post-proceso: tone mapping solo para lo iluminado, pixelado con tramado, grano, aberración. */
export const POST_FRAG = /* glsl */ `
uniform sampler2D uScene;
uniform vec2 uRes; uniform float uTime, uPixel, uDpr, uExposure;
varying vec2 vUv;
${NOISE}
vec3 neutral(vec3 color){
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}
vec3 toSRGB(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float bayer4(vec2 c){
  vec2 m = mod(floor(c), 4.0); int i = int(m.x) + int(m.y) * 4;
  float b[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return b[i] / 16.0 - 0.5;
}
vec3 grade(vec2 uv){
  vec4 s = texture2D(uScene, uv);
  vec3 lit = toSRGB(neutral(s.rgb * uExposure));
  vec3 flat_ = toSRGB(s.rgb);
  return mix(flat_, lit, clamp(s.a, 0.0, 1.0));
}
void main(){
  float pk = smoothstep(0.0, 1.0, uPixel);
  vec2 fc = gl_FragCoord.xy;
  float cell = 1.0;
  if (uPixel > 0.001) { cell = mix(1.0, 7.0 * uDpr, pk); fc = (floor(fc / cell) + 0.5) * cell; }
  vec2 uv = fc / uRes;
  vec2 cc = uv - 0.5;
  float ab = dot(cc, cc) * 0.006 * (1.0 - pk);
  vec3 col = vec3(grade(uv + cc * ab).r, grade(uv).g, grade(uv - cc * ab).b);
  if (uPixel > 0.001) {
    float lv = mix(64.0, 12.0, pk);
    col = floor(col * (lv - 1.0) + 0.5 + bayer4(floor(gl_FragCoord.xy / cell)) * pk * 0.45) / (lv - 1.0);
  }
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.016;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

/** Capa superior de transición: burbujas de chicle que cubren y luego estallan. */
export const INK_FRAG = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uCover, uReveal; uniform vec2 uOrigin; uniform vec3 uColor;
${NOISE}
${BUBBLE_FIELD}
void main(){
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float fc = bubbleField(p, uOrigin, uCover);
  float fr = bubbleField(p, uOrigin, uReveal);
  float cov = smoothstep(0.97, 1.03, fc) * (1.0 - smoothstep(0.97, 1.03, fr));
  float rim = smoothstep(0.85, 0.99, fc) * (1.0 - smoothstep(0.99, 1.0, fc)) + smoothstep(0.85, 0.99, fr) * (1.0 - smoothstep(0.99, 1.0, fr)) * step(0.5, cov + 0.5);
  vec3 col = uColor * (0.97 + 0.06 * vnoise(p * 3.0 + uTime));
  // brillo de gominola en la parte alta de cada burbuja
  col = mix(col, vec3(1.0), smoothstep(1.2, 3.0, fc) * smoothstep(3.0, 1.2, fc) * 0.12);
  float a = max(cov, rim * 0.6);
  col = mix(col, mix(uColor, vec3(1.0), 0.6), rim * (1.0 - cov));
  gl_FragColor = vec4(col * a, a);
}
`
