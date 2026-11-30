#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uCover;
uniform float uReveal;
uniform vec2 uOrigin;
uniform vec3 uColor;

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

// campo de tinta: >0 dentro de la mancha
float field(vec2 p, float prog, vec2 o, float seed) {
  float n1 = fbm(p * 1.3 + seed);
  float n2 = fbm(p * 4.6 + seed * 2.0);
  float d1 = length(p - o);
  float d2 = length(p - (o + vec2(-1.2, 0.8))) * 1.18;
  float d3 = length(p - (o + vec2(1.1, -1.0))) * 1.3;
  float dist = min(d1, min(d2, d3));
  float R = mix(-1.2, 5.8, prog);
  return R - dist + (n1 - 0.5) * 1.2 + (n2 - 0.5) * 0.3;
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float fc = field(p, uCover, uOrigin, 3.0);
  float fr = field(p, uReveal, uOrigin, 3.0);

  float ink = smoothstep(-0.012, 0.012, fc) * (1.0 - smoothstep(-0.012, 0.012, fr));
  float edgeC = smoothstep(0.0, 0.014, fc) * (1.0 - smoothstep(0.014, 0.2, fc));
  float edgeR = (1.0 - smoothstep(-0.2, -0.014, fr)) * smoothstep(-0.2, 0.0, fr) ;
  float edge = max(edgeC * (1.0 - smoothstep(0.0, 0.02, fr)), edgeR * smoothstep(0.0, 0.02, fc));

  float n = fbm(p * 3.0 + uTime * 0.05);
  vec3 col = uColor * (0.93 + 0.14 * n);
  col = mix(col, uColor * 0.62, edge * 0.55);      // borde de pigmento más oscuro
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 71.0) - 0.5) * 0.02;
  outColor = vec4(col * ink, ink);
}
