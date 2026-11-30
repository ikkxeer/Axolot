#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uReveal;
uniform float uHover;
uniform vec2 uMouse;   // 0..1
uniform vec3 uPaper;

in vec2 vUv;
out vec4 outColor;

float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;

  // distorsión líquida bajo el cursor
  vec2 d = (uv - uMouse) * vec2(asp, 1.0);
  float r = length(d);
  float infl = exp(-r * r * 9.0) * uHover;
  vec2 duv = uv + normalize(d + 1e-4) * infl * 0.03 * sin(r * 22.0 - uTime * 5.0);

  // pequeña deriva de "agua" siempre presente
  duv += vec2(sin(uv.y * 14.0 + uTime * 0.8), cos(uv.x * 12.0 + uTime * 0.7)) * 0.0025;

  // máscara procedural: la imagen se "pinta" desde el centro con borde de pigmento
  vec2 c = (uv - vec2(0.5, 0.55)) * vec2(asp, 1.0);
  float n = fbm(uv * 3.2 + 4.0) - 0.5;
  float n2 = fbm(uv * 9.0 + 1.0) - 0.5;
  float f = mix(-0.8, 1.9, uReveal) - length(c) + n * 0.9 + n2 * 0.18;
  float a = smoothstep(-0.01, 0.01, f);
  float edge = smoothstep(0.0, 0.012, f) * (1.0 - smoothstep(0.012, 0.11, f));

  vec3 col = texture(uTex, duv).rgb;
  // separación cromática suave con el cursor
  float ca = infl * 0.012;
  col.r = texture(uTex, duv + vec2(ca, 0.0)).r;
  col.b = texture(uTex, duv - vec2(ca, 0.0)).b;

  col = mix(col, col * 0.78 + uPaper * 0.1, edge * 0.7);
  col *= 0.97 + 0.06 * fbm(uv * 40.0);
  outColor = vec4(col * a, a);
}
