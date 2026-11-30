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

/** Fondo: agua pastel + mancha de tinta entre capítulos + cáusticas + rayos de luz. */
export const BG_FRAG = /* glsl */ `
uniform vec2 uRes; uniform float uTime;
uniform vec3 uColA, uColB; uniform float uInk; uniform vec2 uOrigin;
uniform vec2 uMouse; uniform float uMouseVel; uniform float uScroll;
${NOISE}
void main(){
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec2 dm = p - uMouse; float r = length(dm);
  vec2 pw = p + dm / (r + 0.06) * exp(-r * r * 4.0) * (0.01 + uMouseVel * 0.06) * sin(r * 16.0 - uTime * 4.0);

  // tinta: tres focos que se funden, borde de pigmento acumulado
  float n1 = fbm(pw * 1.2 + vec2(0.0, uTime * 0.01));
  float n2 = fbm(pw * 4.2 + 7.0);
  float d1 = length(pw - uOrigin);
  float d2 = length(pw - (uOrigin + vec2(-1.15, 0.75))) * 1.16;
  float d3 = length(pw - (uOrigin + vec2(1.05, -0.95))) * 1.3;
  float f = mix(-1.1, 5.7, uInk) - min(d1, min(d2, d3)) + (n1 - 0.5) * 1.15 + (n2 - 0.5) * 0.28;
  float inside = smoothstep(-0.012, 0.012, f);
  float edge = smoothstep(0.0, 0.014, f) * (1.0 - smoothstep(0.014, 0.17, f));
  float bleed = smoothstep(-0.4, 0.0, f) * (1.0 - inside);
  vec3 col = mix(uColA * (0.975 + 0.05 * n1), uColB * (0.965 + 0.07 * n2), inside);
  col = mix(col, mix(uColA, uColB, 0.5), bleed * 0.35);
  col = mix(col, uColB * 0.87, edge * 0.45);

  // luz bajo el agua: rayos inclinados + red de cáusticas que deriva con el scroll
  float ang = atan(p.x + 0.9, 2.4 - p.y);
  float rays = pow(vnoise(vec2(ang * 9.0, uTime * 0.08)), 3.0) * smoothstep(-1.4, 1.0, p.y);
  float ca = caustic(pw * 1.15 + vec2(0.0, uScroll * 0.35), uTime * 0.32);
  col += vec3(1.0, 0.99, 0.97) * (rays * 0.085 + ca * 0.075 * (0.55 + 0.45 * smoothstep(-1.0, 1.0, p.y)));
  col *= 1.0 - 0.03 * vnoise(p * 60.0);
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

/** Capa superior de transición: mancha de tinta que cubre y descubre la pantalla. */
export const INK_FRAG = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uCover, uReveal; uniform vec2 uOrigin; uniform vec3 uColor;
${NOISE}
float field(vec2 p, float prog, vec2 o){
  float n1 = fbm(p * 1.3 + 3.0), n2 = fbm(p * 4.6 + 6.0);
  float d = min(length(p - o), min(length(p - (o + vec2(-1.2, 0.8))) * 1.18, length(p - (o + vec2(1.1, -1.0))) * 1.3));
  return mix(-1.2, 5.8, prog) - d + (n1 - 0.5) * 1.2 + (n2 - 0.5) * 0.3;
}
void main(){
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float fc = field(p, uCover, uOrigin), fr = field(p, uReveal, uOrigin);
  float ink = smoothstep(-0.012, 0.012, fc) * (1.0 - smoothstep(-0.012, 0.012, fr));
  float e1 = smoothstep(0.0, 0.014, fc) * (1.0 - smoothstep(0.014, 0.2, fc)) * (1.0 - smoothstep(0.0, 0.02, fr));
  float e2 = smoothstep(-0.2, 0.0, fr) * (1.0 - smoothstep(-0.014, 0.0, fr)) * smoothstep(0.0, 0.02, fc);
  vec3 col = uColor * (0.93 + 0.14 * fbm(p * 3.0 + uTime * 0.05));
  col = mix(col, uColor * 0.62, max(e1, e2) * 0.55);
  gl_FragColor = vec4(col * ink, ink);
}
`
